//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_feature_phone_ack_dto.g.dart';

/// TertiaryFeaturePhoneAckDto
///
/// Properties:
/// * [admitted] - Whether the message was recorded as evidence
/// * [createsPresence] - Always false: a feature-phone message never creates presence
@BuiltValue()
abstract class TertiaryFeaturePhoneAckDto
    implements
        Built<TertiaryFeaturePhoneAckDto, TertiaryFeaturePhoneAckDtoBuilder> {
  /// Whether the message was recorded as evidence
  @BuiltValueField(wireName: r'admitted')
  bool get admitted;

  /// Always false: a feature-phone message never creates presence
  @BuiltValueField(wireName: r'creates_presence')
  bool get createsPresence;

  TertiaryFeaturePhoneAckDto._();

  factory TertiaryFeaturePhoneAckDto([
    void updates(TertiaryFeaturePhoneAckDtoBuilder b),
  ]) = _$TertiaryFeaturePhoneAckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryFeaturePhoneAckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryFeaturePhoneAckDto> get serializer =>
      _$TertiaryFeaturePhoneAckDtoSerializer();
}

class _$TertiaryFeaturePhoneAckDtoSerializer
    implements PrimitiveSerializer<TertiaryFeaturePhoneAckDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryFeaturePhoneAckDto,
    _$TertiaryFeaturePhoneAckDto,
  ];

  @override
  final String wireName = r'TertiaryFeaturePhoneAckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryFeaturePhoneAckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'admitted';
    yield serializers.serialize(
      object.admitted,
      specifiedType: const FullType(bool),
    );
    yield r'creates_presence';
    yield serializers.serialize(
      object.createsPresence,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryFeaturePhoneAckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required TertiaryFeaturePhoneAckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'admitted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.admitted = valueDes;
          break;
        case r'creates_presence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.createsPresence = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryFeaturePhoneAckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryFeaturePhoneAckDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

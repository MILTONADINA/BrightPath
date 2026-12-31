//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'governed_publication_dto.g.dart';

/// GovernedPublicationDto
///
/// Properties:
/// * [intentId] - Client id of this write
/// * [reason]
@BuiltValue()
abstract class GovernedPublicationDto
    implements Built<GovernedPublicationDto, GovernedPublicationDtoBuilder> {
  /// Client id of this write
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  GovernedPublicationDto._();

  factory GovernedPublicationDto(
          [void updates(GovernedPublicationDtoBuilder b)]) =
      _$GovernedPublicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GovernedPublicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GovernedPublicationDto> get serializer =>
      _$GovernedPublicationDtoSerializer();
}

class _$GovernedPublicationDtoSerializer
    implements PrimitiveSerializer<GovernedPublicationDto> {
  @override
  final Iterable<Type> types = const [
    GovernedPublicationDto,
    _$GovernedPublicationDto
  ];

  @override
  final String wireName = r'GovernedPublicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GovernedPublicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GovernedPublicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required GovernedPublicationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GovernedPublicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GovernedPublicationDtoBuilder();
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

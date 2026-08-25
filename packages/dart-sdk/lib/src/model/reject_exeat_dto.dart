//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'reject_exeat_dto.g.dart';

/// RejectExeatDto
///
/// Properties:
/// * [reason] - Reason for rejection
@BuiltValue()
abstract class RejectExeatDto
    implements Built<RejectExeatDto, RejectExeatDtoBuilder> {
  /// Reason for rejection
  @BuiltValueField(wireName: r'reason')
  String get reason;

  RejectExeatDto._();

  factory RejectExeatDto([void updates(RejectExeatDtoBuilder b)]) =
      _$RejectExeatDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RejectExeatDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RejectExeatDto> get serializer =>
      _$RejectExeatDtoSerializer();
}

class _$RejectExeatDtoSerializer
    implements PrimitiveSerializer<RejectExeatDto> {
  @override
  final Iterable<Type> types = const [RejectExeatDto, _$RejectExeatDto];

  @override
  final String wireName = r'RejectExeatDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RejectExeatDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RejectExeatDto object, {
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
    required RejectExeatDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  RejectExeatDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RejectExeatDtoBuilder();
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

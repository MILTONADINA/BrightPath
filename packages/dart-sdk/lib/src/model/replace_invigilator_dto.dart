//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'replace_invigilator_dto.g.dart';

/// ReplaceInvigilatorDto
///
/// Properties:
/// * [expectedVersion] - Base lifecycle version read by the caller
/// * [replacementStaffId] - Replacement staff member
/// * [reason] - Reason for the replacement
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class ReplaceInvigilatorDto
    implements Built<ReplaceInvigilatorDto, ReplaceInvigilatorDtoBuilder> {
  /// Base lifecycle version read by the caller
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// Replacement staff member
  @BuiltValueField(wireName: r'replacement_staff_id')
  String get replacementStaffId;

  /// Reason for the replacement
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  ReplaceInvigilatorDto._();

  factory ReplaceInvigilatorDto([
    void updates(ReplaceInvigilatorDtoBuilder b),
  ]) = _$ReplaceInvigilatorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReplaceInvigilatorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReplaceInvigilatorDto> get serializer =>
      _$ReplaceInvigilatorDtoSerializer();
}

class _$ReplaceInvigilatorDtoSerializer
    implements PrimitiveSerializer<ReplaceInvigilatorDto> {
  @override
  final Iterable<Type> types = const [
    ReplaceInvigilatorDto,
    _$ReplaceInvigilatorDto,
  ];

  @override
  final String wireName = r'ReplaceInvigilatorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReplaceInvigilatorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'replacement_staff_id';
    yield serializers.serialize(
      object.replacementStaffId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReplaceInvigilatorDto object, {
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
    required ReplaceInvigilatorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'replacement_staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.replacementStaffId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReplaceInvigilatorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReplaceInvigilatorDtoBuilder();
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

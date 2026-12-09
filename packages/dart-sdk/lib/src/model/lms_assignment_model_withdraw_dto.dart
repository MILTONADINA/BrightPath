//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_model_withdraw_dto.g.dart';

/// LmsAssignmentModelWithdrawDto
///
/// Properties:
/// * [intentId]
/// * [reason]
@BuiltValue()
abstract class LmsAssignmentModelWithdrawDto
    implements
        Built<
          LmsAssignmentModelWithdrawDto,
          LmsAssignmentModelWithdrawDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  LmsAssignmentModelWithdrawDto._();

  factory LmsAssignmentModelWithdrawDto([
    void updates(LmsAssignmentModelWithdrawDtoBuilder b),
  ]) = _$LmsAssignmentModelWithdrawDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentModelWithdrawDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentModelWithdrawDto> get serializer =>
      _$LmsAssignmentModelWithdrawDtoSerializer();
}

class _$LmsAssignmentModelWithdrawDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentModelWithdrawDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentModelWithdrawDto,
    _$LmsAssignmentModelWithdrawDto,
  ];

  @override
  final String wireName = r'LmsAssignmentModelWithdrawDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentModelWithdrawDto object, {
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
    LmsAssignmentModelWithdrawDto object, {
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
    required LmsAssignmentModelWithdrawDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentModelWithdrawDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentModelWithdrawDtoBuilder();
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

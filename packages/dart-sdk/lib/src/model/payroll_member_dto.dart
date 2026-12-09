//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/payroll_amount_dto.dart';
import 'package:brightpath_api/src/model/payroll_adjustment_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_member_dto.g.dart';

/// PayrollMemberDto
///
/// Properties:
/// * [employeeId]
/// * [employmentVersionId]
/// * [compensationVersionId]
/// * [payeeAccountId]
/// * [inputsDigest]
/// * [userId]
/// * [base_]
/// * [adjustments]
@BuiltValue()
abstract class PayrollMemberDto
    implements Built<PayrollMemberDto, PayrollMemberDtoBuilder> {
  @BuiltValueField(wireName: r'employeeId')
  String get employeeId;

  @BuiltValueField(wireName: r'employmentVersionId')
  String get employmentVersionId;

  @BuiltValueField(wireName: r'compensationVersionId')
  String get compensationVersionId;

  @BuiltValueField(wireName: r'payeeAccountId')
  String get payeeAccountId;

  @BuiltValueField(wireName: r'inputsDigest')
  String get inputsDigest;

  @BuiltValueField(wireName: r'userId')
  String? get userId;

  @BuiltValueField(wireName: r'base')
  PayrollAmountDto get base_;

  @BuiltValueField(wireName: r'adjustments')
  BuiltList<PayrollAdjustmentDto> get adjustments;

  PayrollMemberDto._();

  factory PayrollMemberDto([void updates(PayrollMemberDtoBuilder b)]) =
      _$PayrollMemberDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollMemberDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollMemberDto> get serializer =>
      _$PayrollMemberDtoSerializer();
}

class _$PayrollMemberDtoSerializer
    implements PrimitiveSerializer<PayrollMemberDto> {
  @override
  final Iterable<Type> types = const [PayrollMemberDto, _$PayrollMemberDto];

  @override
  final String wireName = r'PayrollMemberDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollMemberDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'employeeId';
    yield serializers.serialize(
      object.employeeId,
      specifiedType: const FullType(String),
    );
    yield r'employmentVersionId';
    yield serializers.serialize(
      object.employmentVersionId,
      specifiedType: const FullType(String),
    );
    yield r'compensationVersionId';
    yield serializers.serialize(
      object.compensationVersionId,
      specifiedType: const FullType(String),
    );
    yield r'payeeAccountId';
    yield serializers.serialize(
      object.payeeAccountId,
      specifiedType: const FullType(String),
    );
    yield r'inputsDigest';
    yield serializers.serialize(
      object.inputsDigest,
      specifiedType: const FullType(String),
    );
    if (object.userId != null) {
      yield r'userId';
      yield serializers.serialize(
        object.userId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'base';
    yield serializers.serialize(
      object.base_,
      specifiedType: const FullType(PayrollAmountDto),
    );
    yield r'adjustments';
    yield serializers.serialize(
      object.adjustments,
      specifiedType: const FullType(BuiltList, [
        FullType(PayrollAdjustmentDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollMemberDto object, {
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
    required PayrollMemberDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'employeeId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.employeeId = valueDes;
          break;
        case r'employmentVersionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.employmentVersionId = valueDes;
          break;
        case r'compensationVersionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.compensationVersionId = valueDes;
          break;
        case r'payeeAccountId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.payeeAccountId = valueDes;
          break;
        case r'inputsDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.inputsDigest = valueDes;
          break;
        case r'userId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.userId = valueDes;
          break;
        case r'base':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(PayrollAmountDto),
                  )
                  as PayrollAmountDto;
          result.base_.replace(valueDes);
          break;
        case r'adjustments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PayrollAdjustmentDto),
                    ]),
                  )
                  as BuiltList<PayrollAdjustmentDto>;
          result.adjustments.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollMemberDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollMemberDtoBuilder();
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

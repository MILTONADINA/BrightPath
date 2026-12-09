//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_reconciliation_response_dto.g.dart';

/// StaffPayrollReconciliationResponseDto
///
/// Properties:
/// * [instructionId]
/// * [replay]
/// * [state]
@BuiltValue()
abstract class StaffPayrollReconciliationResponseDto
    implements
        Built<
          StaffPayrollReconciliationResponseDto,
          StaffPayrollReconciliationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'instructionId')
  String get instructionId;

  @BuiltValueField(wireName: r'replay')
  bool get replay;

  @BuiltValueField(wireName: r'state')
  StaffPayrollReconciliationResponseDtoStateEnum get state;
  // enum stateEnum {  INSTRUCTED,  INDETERMINATE,  ACCEPTED,  SETTLED,  RETURNED,  UNRESOLVED,  };

  StaffPayrollReconciliationResponseDto._();

  factory StaffPayrollReconciliationResponseDto([
    void updates(StaffPayrollReconciliationResponseDtoBuilder b),
  ]) = _$StaffPayrollReconciliationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollReconciliationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollReconciliationResponseDto> get serializer =>
      _$StaffPayrollReconciliationResponseDtoSerializer();
}

class _$StaffPayrollReconciliationResponseDtoSerializer
    implements PrimitiveSerializer<StaffPayrollReconciliationResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollReconciliationResponseDto,
    _$StaffPayrollReconciliationResponseDto,
  ];

  @override
  final String wireName = r'StaffPayrollReconciliationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollReconciliationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'instructionId';
    yield serializers.serialize(
      object.instructionId,
      specifiedType: const FullType(String),
    );
    yield r'replay';
    yield serializers.serialize(
      object.replay,
      specifiedType: const FullType(bool),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        StaffPayrollReconciliationResponseDtoStateEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollReconciliationResponseDto object, {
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
    required StaffPayrollReconciliationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'instructionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.instructionId = valueDes;
          break;
        case r'replay':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replay = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffPayrollReconciliationResponseDtoStateEnum,
                    ),
                  )
                  as StaffPayrollReconciliationResponseDtoStateEnum;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollReconciliationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollReconciliationResponseDtoBuilder();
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

class StaffPayrollReconciliationResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'INSTRUCTED')
  static const StaffPayrollReconciliationResponseDtoStateEnum INSTRUCTED =
      _$staffPayrollReconciliationResponseDtoStateEnum_INSTRUCTED;
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const StaffPayrollReconciliationResponseDtoStateEnum INDETERMINATE =
      _$staffPayrollReconciliationResponseDtoStateEnum_INDETERMINATE;
  @BuiltValueEnumConst(wireName: r'ACCEPTED')
  static const StaffPayrollReconciliationResponseDtoStateEnum ACCEPTED =
      _$staffPayrollReconciliationResponseDtoStateEnum_ACCEPTED;
  @BuiltValueEnumConst(wireName: r'SETTLED')
  static const StaffPayrollReconciliationResponseDtoStateEnum SETTLED =
      _$staffPayrollReconciliationResponseDtoStateEnum_SETTLED;
  @BuiltValueEnumConst(wireName: r'RETURNED')
  static const StaffPayrollReconciliationResponseDtoStateEnum RETURNED =
      _$staffPayrollReconciliationResponseDtoStateEnum_RETURNED;
  @BuiltValueEnumConst(wireName: r'UNRESOLVED')
  static const StaffPayrollReconciliationResponseDtoStateEnum UNRESOLVED =
      _$staffPayrollReconciliationResponseDtoStateEnum_UNRESOLVED;

  static Serializer<StaffPayrollReconciliationResponseDtoStateEnum>
  get serializer => _$staffPayrollReconciliationResponseDtoStateEnumSerializer;

  const StaffPayrollReconciliationResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<StaffPayrollReconciliationResponseDtoStateEnum> get values =>
      _$staffPayrollReconciliationResponseDtoStateEnumValues;
  static StaffPayrollReconciliationResponseDtoStateEnum valueOf(String name) =>
      _$staffPayrollReconciliationResponseDtoStateEnumValueOf(name);
}

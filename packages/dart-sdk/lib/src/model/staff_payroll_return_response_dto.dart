//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/staff_payroll_recovery_action_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_return_response_dto.g.dart';

/// StaffPayrollReturnResponseDto
///
/// Properties:
/// * [instructionId]
/// * [replay]
/// * [state]
/// * [facts] - Facts in the ledger
/// * [recovery]
@BuiltValue()
abstract class StaffPayrollReturnResponseDto
    implements
        Built<
          StaffPayrollReturnResponseDto,
          StaffPayrollReturnResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'instructionId')
  String get instructionId;

  @BuiltValueField(wireName: r'replay')
  bool get replay;

  @BuiltValueField(wireName: r'state')
  StaffPayrollReturnResponseDtoStateEnum get state;
  // enum stateEnum {  INSTRUCTED,  INDETERMINATE,  ACCEPTED,  SETTLED,  RETURNED,  UNRESOLVED,  };

  /// Facts in the ledger
  @BuiltValueField(wireName: r'facts')
  int get facts;

  @BuiltValueField(wireName: r'recovery')
  StaffPayrollRecoveryActionDto? get recovery;

  StaffPayrollReturnResponseDto._();

  factory StaffPayrollReturnResponseDto([
    void updates(StaffPayrollReturnResponseDtoBuilder b),
  ]) = _$StaffPayrollReturnResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollReturnResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollReturnResponseDto> get serializer =>
      _$StaffPayrollReturnResponseDtoSerializer();
}

class _$StaffPayrollReturnResponseDtoSerializer
    implements PrimitiveSerializer<StaffPayrollReturnResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollReturnResponseDto,
    _$StaffPayrollReturnResponseDto,
  ];

  @override
  final String wireName = r'StaffPayrollReturnResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollReturnResponseDto object, {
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
      specifiedType: const FullType(StaffPayrollReturnResponseDtoStateEnum),
    );
    yield r'facts';
    yield serializers.serialize(
      object.facts,
      specifiedType: const FullType(int),
    );
    yield r'recovery';
    yield object.recovery == null
        ? null
        : serializers.serialize(
            object.recovery,
            specifiedType: const FullType.nullable(
              StaffPayrollRecoveryActionDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollReturnResponseDto object, {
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
    required StaffPayrollReturnResponseDtoBuilder result,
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
                      StaffPayrollReturnResponseDtoStateEnum,
                    ),
                  )
                  as StaffPayrollReturnResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'facts':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.facts = valueDes;
          break;
        case r'recovery':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      StaffPayrollRecoveryActionDto,
                    ),
                  )
                  as StaffPayrollRecoveryActionDto?;
          if (valueDes == null) continue;
          result.recovery.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollReturnResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollReturnResponseDtoBuilder();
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

class StaffPayrollReturnResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'INSTRUCTED')
  static const StaffPayrollReturnResponseDtoStateEnum INSTRUCTED =
      _$staffPayrollReturnResponseDtoStateEnum_INSTRUCTED;
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const StaffPayrollReturnResponseDtoStateEnum INDETERMINATE =
      _$staffPayrollReturnResponseDtoStateEnum_INDETERMINATE;
  @BuiltValueEnumConst(wireName: r'ACCEPTED')
  static const StaffPayrollReturnResponseDtoStateEnum ACCEPTED =
      _$staffPayrollReturnResponseDtoStateEnum_ACCEPTED;
  @BuiltValueEnumConst(wireName: r'SETTLED')
  static const StaffPayrollReturnResponseDtoStateEnum SETTLED =
      _$staffPayrollReturnResponseDtoStateEnum_SETTLED;
  @BuiltValueEnumConst(wireName: r'RETURNED')
  static const StaffPayrollReturnResponseDtoStateEnum RETURNED =
      _$staffPayrollReturnResponseDtoStateEnum_RETURNED;
  @BuiltValueEnumConst(wireName: r'UNRESOLVED')
  static const StaffPayrollReturnResponseDtoStateEnum UNRESOLVED =
      _$staffPayrollReturnResponseDtoStateEnum_UNRESOLVED;

  static Serializer<StaffPayrollReturnResponseDtoStateEnum> get serializer =>
      _$staffPayrollReturnResponseDtoStateEnumSerializer;

  const StaffPayrollReturnResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<StaffPayrollReturnResponseDtoStateEnum> get values =>
      _$staffPayrollReturnResponseDtoStateEnumValues;
  static StaffPayrollReturnResponseDtoStateEnum valueOf(String name) =>
      _$staffPayrollReturnResponseDtoStateEnumValueOf(name);
}

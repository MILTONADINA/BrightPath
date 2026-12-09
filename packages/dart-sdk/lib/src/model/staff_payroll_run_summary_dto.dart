//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_run_summary_dto.g.dart';

/// StaffPayrollRunSummaryDto
///
/// Properties:
/// * [runId]
/// * [version]
/// * [status]
/// * [cohortDigest]
/// * [calculationDigest]
/// * [memberCount]
@BuiltValue()
abstract class StaffPayrollRunSummaryDto
    implements
        Built<StaffPayrollRunSummaryDto, StaffPayrollRunSummaryDtoBuilder> {
  @BuiltValueField(wireName: r'runId')
  String get runId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'status')
  StaffPayrollRunSummaryDtoStatusEnum get status;
  // enum statusEnum {  DRAFT,  FROZEN,  CALCULATED,  APPROVED,  EXPORTED,  CLOSED,  };

  @BuiltValueField(wireName: r'cohortDigest')
  String get cohortDigest;

  @BuiltValueField(wireName: r'calculationDigest')
  String? get calculationDigest;

  @BuiltValueField(wireName: r'memberCount')
  num get memberCount;

  StaffPayrollRunSummaryDto._();

  factory StaffPayrollRunSummaryDto([
    void updates(StaffPayrollRunSummaryDtoBuilder b),
  ]) = _$StaffPayrollRunSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollRunSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollRunSummaryDto> get serializer =>
      _$StaffPayrollRunSummaryDtoSerializer();
}

class _$StaffPayrollRunSummaryDtoSerializer
    implements PrimitiveSerializer<StaffPayrollRunSummaryDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollRunSummaryDto,
    _$StaffPayrollRunSummaryDto,
  ];

  @override
  final String wireName = r'StaffPayrollRunSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollRunSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'runId';
    yield serializers.serialize(
      object.runId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(StaffPayrollRunSummaryDtoStatusEnum),
    );
    yield r'cohortDigest';
    yield serializers.serialize(
      object.cohortDigest,
      specifiedType: const FullType(String),
    );
    yield r'calculationDigest';
    yield object.calculationDigest == null
        ? null
        : serializers.serialize(
            object.calculationDigest,
            specifiedType: const FullType.nullable(String),
          );
    yield r'memberCount';
    yield serializers.serialize(
      object.memberCount,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollRunSummaryDto object, {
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
    required StaffPayrollRunSummaryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'runId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.runId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffPayrollRunSummaryDtoStatusEnum,
                    ),
                  )
                  as StaffPayrollRunSummaryDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'cohortDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortDigest = valueDes;
          break;
        case r'calculationDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.calculationDigest = valueDes;
          break;
        case r'memberCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.memberCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollRunSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollRunSummaryDtoBuilder();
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

class StaffPayrollRunSummaryDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DRAFT')
  static const StaffPayrollRunSummaryDtoStatusEnum DRAFT =
      _$staffPayrollRunSummaryDtoStatusEnum_DRAFT;
  @BuiltValueEnumConst(wireName: r'FROZEN')
  static const StaffPayrollRunSummaryDtoStatusEnum FROZEN =
      _$staffPayrollRunSummaryDtoStatusEnum_FROZEN;
  @BuiltValueEnumConst(wireName: r'CALCULATED')
  static const StaffPayrollRunSummaryDtoStatusEnum CALCULATED =
      _$staffPayrollRunSummaryDtoStatusEnum_CALCULATED;
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const StaffPayrollRunSummaryDtoStatusEnum APPROVED =
      _$staffPayrollRunSummaryDtoStatusEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'EXPORTED')
  static const StaffPayrollRunSummaryDtoStatusEnum EXPORTED =
      _$staffPayrollRunSummaryDtoStatusEnum_EXPORTED;
  @BuiltValueEnumConst(wireName: r'CLOSED')
  static const StaffPayrollRunSummaryDtoStatusEnum CLOSED =
      _$staffPayrollRunSummaryDtoStatusEnum_CLOSED;

  static Serializer<StaffPayrollRunSummaryDtoStatusEnum> get serializer =>
      _$staffPayrollRunSummaryDtoStatusEnumSerializer;

  const StaffPayrollRunSummaryDtoStatusEnum._(String name) : super(name);

  static BuiltSet<StaffPayrollRunSummaryDtoStatusEnum> get values =>
      _$staffPayrollRunSummaryDtoStatusEnumValues;
  static StaffPayrollRunSummaryDtoStatusEnum valueOf(String name) =>
      _$staffPayrollRunSummaryDtoStatusEnumValueOf(name);
}

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_generate_attendance_export_dto.g.dart';

/// RecordBoundariesGenerateAttendanceExportDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same export
/// * [cohortId] - classes.id of the cohort
/// * [periodFrom]
/// * [periodTo]
/// * [purpose]
@BuiltValue()
abstract class RecordBoundariesGenerateAttendanceExportDto
    implements
        Built<
          RecordBoundariesGenerateAttendanceExportDto,
          RecordBoundariesGenerateAttendanceExportDtoBuilder
        > {
  /// Client intent; a replay returns the same export
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// classes.id of the cohort
  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'period_from')
  String get periodFrom;

  @BuiltValueField(wireName: r'period_to')
  String get periodTo;

  @BuiltValueField(wireName: r'purpose')
  RecordBoundariesGenerateAttendanceExportDtoPurposeEnum get purpose;
  // enum purposeEnum {  STAFF_INTERNAL_COHORT_REGISTER,  };

  RecordBoundariesGenerateAttendanceExportDto._();

  factory RecordBoundariesGenerateAttendanceExportDto([
    void updates(RecordBoundariesGenerateAttendanceExportDtoBuilder b),
  ]) = _$RecordBoundariesGenerateAttendanceExportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesGenerateAttendanceExportDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesGenerateAttendanceExportDto>
  get serializer => _$RecordBoundariesGenerateAttendanceExportDtoSerializer();
}

class _$RecordBoundariesGenerateAttendanceExportDtoSerializer
    implements
        PrimitiveSerializer<RecordBoundariesGenerateAttendanceExportDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesGenerateAttendanceExportDto,
    _$RecordBoundariesGenerateAttendanceExportDto,
  ];

  @override
  final String wireName = r'RecordBoundariesGenerateAttendanceExportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesGenerateAttendanceExportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'period_from';
    yield serializers.serialize(
      object.periodFrom,
      specifiedType: const FullType(String),
    );
    yield r'period_to';
    yield serializers.serialize(
      object.periodTo,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(
        RecordBoundariesGenerateAttendanceExportDtoPurposeEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesGenerateAttendanceExportDto object, {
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
    required RecordBoundariesGenerateAttendanceExportDtoBuilder result,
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
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'period_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodFrom = valueDes;
          break;
        case r'period_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodTo = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesGenerateAttendanceExportDtoPurposeEnum,
                    ),
                  )
                  as RecordBoundariesGenerateAttendanceExportDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesGenerateAttendanceExportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesGenerateAttendanceExportDtoBuilder();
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

class RecordBoundariesGenerateAttendanceExportDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'STAFF_INTERNAL_COHORT_REGISTER')
  static const RecordBoundariesGenerateAttendanceExportDtoPurposeEnum
  STAFF_INTERNAL_COHORT_REGISTER =
      _$recordBoundariesGenerateAttendanceExportDtoPurposeEnum_STAFF_INTERNAL_COHORT_REGISTER;

  static Serializer<RecordBoundariesGenerateAttendanceExportDtoPurposeEnum>
  get serializer =>
      _$recordBoundariesGenerateAttendanceExportDtoPurposeEnumSerializer;

  const RecordBoundariesGenerateAttendanceExportDtoPurposeEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesGenerateAttendanceExportDtoPurposeEnum>
  get values => _$recordBoundariesGenerateAttendanceExportDtoPurposeEnumValues;
  static RecordBoundariesGenerateAttendanceExportDtoPurposeEnum valueOf(
    String name,
  ) => _$recordBoundariesGenerateAttendanceExportDtoPurposeEnumValueOf(name);
}

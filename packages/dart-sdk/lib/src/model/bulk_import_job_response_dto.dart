//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/bulk_import_job_error_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_import_job_response_dto.g.dart';

/// BulkImportJobResponseDto
///
/// Properties:
/// * [id]
/// * [entityType]
/// * [fileName]
/// * [status]
/// * [totalRows]
/// * [processedRows]
/// * [createdRows]
/// * [failedRows]
/// * [errors]
/// * [errorsTotal]
/// * [errorsTruncated]
/// * [canCancel]
/// * [canRetry]
/// * [createdAt]
/// * [completedAt]
@BuiltValue()
abstract class BulkImportJobResponseDto
    implements
        Built<BulkImportJobResponseDto, BulkImportJobResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'entityType')
  BulkImportJobResponseDtoEntityTypeEnum get entityType;
  // enum entityTypeEnum {  students,  staff,  };

  @BuiltValueField(wireName: r'fileName')
  String? get fileName;

  @BuiltValueField(wireName: r'status')
  BulkImportJobResponseDtoStatusEnum get status;
  // enum statusEnum {  pending,  processing,  cancel_requested,  cancelled,  completed,  completed_with_errors,  failed,  reconciliation_required,  };

  @BuiltValueField(wireName: r'totalRows')
  num get totalRows;

  @BuiltValueField(wireName: r'processedRows')
  num get processedRows;

  @BuiltValueField(wireName: r'createdRows')
  num get createdRows;

  @BuiltValueField(wireName: r'failedRows')
  num get failedRows;

  @BuiltValueField(wireName: r'errors')
  BuiltList<BulkImportJobErrorResponseDto> get errors;

  @BuiltValueField(wireName: r'errorsTotal')
  num get errorsTotal;

  @BuiltValueField(wireName: r'errorsTruncated')
  bool get errorsTruncated;

  @BuiltValueField(wireName: r'canCancel')
  bool get canCancel;

  @BuiltValueField(wireName: r'canRetry')
  bool get canRetry;

  @BuiltValueField(wireName: r'createdAt')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'completedAt')
  DateTime? get completedAt;

  BulkImportJobResponseDto._();

  factory BulkImportJobResponseDto([
    void updates(BulkImportJobResponseDtoBuilder b),
  ]) = _$BulkImportJobResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkImportJobResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkImportJobResponseDto> get serializer =>
      _$BulkImportJobResponseDtoSerializer();
}

class _$BulkImportJobResponseDtoSerializer
    implements PrimitiveSerializer<BulkImportJobResponseDto> {
  @override
  final Iterable<Type> types = const [
    BulkImportJobResponseDto,
    _$BulkImportJobResponseDto,
  ];

  @override
  final String wireName = r'BulkImportJobResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkImportJobResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'entityType';
    yield serializers.serialize(
      object.entityType,
      specifiedType: const FullType(BulkImportJobResponseDtoEntityTypeEnum),
    );
    yield r'fileName';
    yield object.fileName == null
        ? null
        : serializers.serialize(
            object.fileName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(BulkImportJobResponseDtoStatusEnum),
    );
    yield r'totalRows';
    yield serializers.serialize(
      object.totalRows,
      specifiedType: const FullType(num),
    );
    yield r'processedRows';
    yield serializers.serialize(
      object.processedRows,
      specifiedType: const FullType(num),
    );
    yield r'createdRows';
    yield serializers.serialize(
      object.createdRows,
      specifiedType: const FullType(num),
    );
    yield r'failedRows';
    yield serializers.serialize(
      object.failedRows,
      specifiedType: const FullType(num),
    );
    yield r'errors';
    yield serializers.serialize(
      object.errors,
      specifiedType: const FullType(BuiltList, [
        FullType(BulkImportJobErrorResponseDto),
      ]),
    );
    yield r'errorsTotal';
    yield serializers.serialize(
      object.errorsTotal,
      specifiedType: const FullType(num),
    );
    yield r'errorsTruncated';
    yield serializers.serialize(
      object.errorsTruncated,
      specifiedType: const FullType(bool),
    );
    yield r'canCancel';
    yield serializers.serialize(
      object.canCancel,
      specifiedType: const FullType(bool),
    );
    yield r'canRetry';
    yield serializers.serialize(
      object.canRetry,
      specifiedType: const FullType(bool),
    );
    yield r'createdAt';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'completedAt';
    yield object.completedAt == null
        ? null
        : serializers.serialize(
            object.completedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkImportJobResponseDto object, {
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
    required BulkImportJobResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'entityType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BulkImportJobResponseDtoEntityTypeEnum,
                    ),
                  )
                  as BulkImportJobResponseDtoEntityTypeEnum;
          result.entityType = valueDes;
          break;
        case r'fileName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fileName = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BulkImportJobResponseDtoStatusEnum,
                    ),
                  )
                  as BulkImportJobResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'totalRows':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalRows = valueDes;
          break;
        case r'processedRows':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.processedRows = valueDes;
          break;
        case r'createdRows':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.createdRows = valueDes;
          break;
        case r'failedRows':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.failedRows = valueDes;
          break;
        case r'errors':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BulkImportJobErrorResponseDto),
                    ]),
                  )
                  as BuiltList<BulkImportJobErrorResponseDto>;
          result.errors.replace(valueDes);
          break;
        case r'errorsTotal':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.errorsTotal = valueDes;
          break;
        case r'errorsTruncated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.errorsTruncated = valueDes;
          break;
        case r'canCancel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.canCancel = valueDes;
          break;
        case r'canRetry':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.canRetry = valueDes;
          break;
        case r'createdAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'completedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.completedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkImportJobResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkImportJobResponseDtoBuilder();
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

class BulkImportJobResponseDtoEntityTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'students')
  static const BulkImportJobResponseDtoEntityTypeEnum students =
      _$bulkImportJobResponseDtoEntityTypeEnum_students;
  @BuiltValueEnumConst(wireName: r'staff')
  static const BulkImportJobResponseDtoEntityTypeEnum staff =
      _$bulkImportJobResponseDtoEntityTypeEnum_staff;

  static Serializer<BulkImportJobResponseDtoEntityTypeEnum> get serializer =>
      _$bulkImportJobResponseDtoEntityTypeEnumSerializer;

  const BulkImportJobResponseDtoEntityTypeEnum._(String name) : super(name);

  static BuiltSet<BulkImportJobResponseDtoEntityTypeEnum> get values =>
      _$bulkImportJobResponseDtoEntityTypeEnumValues;
  static BulkImportJobResponseDtoEntityTypeEnum valueOf(String name) =>
      _$bulkImportJobResponseDtoEntityTypeEnumValueOf(name);
}

class BulkImportJobResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const BulkImportJobResponseDtoStatusEnum pending =
      _$bulkImportJobResponseDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'processing')
  static const BulkImportJobResponseDtoStatusEnum processing =
      _$bulkImportJobResponseDtoStatusEnum_processing;
  @BuiltValueEnumConst(wireName: r'cancel_requested')
  static const BulkImportJobResponseDtoStatusEnum cancelRequested =
      _$bulkImportJobResponseDtoStatusEnum_cancelRequested;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const BulkImportJobResponseDtoStatusEnum cancelled =
      _$bulkImportJobResponseDtoStatusEnum_cancelled;
  @BuiltValueEnumConst(wireName: r'completed')
  static const BulkImportJobResponseDtoStatusEnum completed =
      _$bulkImportJobResponseDtoStatusEnum_completed;
  @BuiltValueEnumConst(wireName: r'completed_with_errors')
  static const BulkImportJobResponseDtoStatusEnum completedWithErrors =
      _$bulkImportJobResponseDtoStatusEnum_completedWithErrors;
  @BuiltValueEnumConst(wireName: r'failed')
  static const BulkImportJobResponseDtoStatusEnum failed =
      _$bulkImportJobResponseDtoStatusEnum_failed;
  @BuiltValueEnumConst(wireName: r'reconciliation_required')
  static const BulkImportJobResponseDtoStatusEnum reconciliationRequired =
      _$bulkImportJobResponseDtoStatusEnum_reconciliationRequired;

  static Serializer<BulkImportJobResponseDtoStatusEnum> get serializer =>
      _$bulkImportJobResponseDtoStatusEnumSerializer;

  const BulkImportJobResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<BulkImportJobResponseDtoStatusEnum> get values =>
      _$bulkImportJobResponseDtoStatusEnumValues;
  static BulkImportJobResponseDtoStatusEnum valueOf(String name) =>
      _$bulkImportJobResponseDtoStatusEnumValueOf(name);
}

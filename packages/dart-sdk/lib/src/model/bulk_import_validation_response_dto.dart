//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/bulk_import_duplicate_response_dto.dart';
import 'package:brightpath_api/src/model/bulk_import_issue_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_import_validation_response_dto.g.dart';

/// BulkImportValidationResponseDto
///
/// Properties:
/// * [valid]
/// * [totalRows]
/// * [validRows]
/// * [invalidRows]
/// * [errors]
/// * [duplicates]
/// * [warnings]
/// * [errorsTotal]
/// * [warningsTotal]
/// * [errorsTruncated]
/// * [warningsTruncated]
@BuiltValue()
abstract class BulkImportValidationResponseDto
    implements
        Built<
          BulkImportValidationResponseDto,
          BulkImportValidationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'valid')
  bool get valid;

  @BuiltValueField(wireName: r'totalRows')
  num get totalRows;

  @BuiltValueField(wireName: r'validRows')
  num get validRows;

  @BuiltValueField(wireName: r'invalidRows')
  num get invalidRows;

  @BuiltValueField(wireName: r'errors')
  BuiltList<BulkImportIssueResponseDto> get errors;

  @BuiltValueField(wireName: r'duplicates')
  BuiltList<BulkImportDuplicateResponseDto> get duplicates;

  @BuiltValueField(wireName: r'warnings')
  BuiltList<BulkImportIssueResponseDto> get warnings;

  @BuiltValueField(wireName: r'errorsTotal')
  num get errorsTotal;

  @BuiltValueField(wireName: r'warningsTotal')
  num get warningsTotal;

  @BuiltValueField(wireName: r'errorsTruncated')
  bool get errorsTruncated;

  @BuiltValueField(wireName: r'warningsTruncated')
  bool get warningsTruncated;

  BulkImportValidationResponseDto._();

  factory BulkImportValidationResponseDto([
    void updates(BulkImportValidationResponseDtoBuilder b),
  ]) = _$BulkImportValidationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkImportValidationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkImportValidationResponseDto> get serializer =>
      _$BulkImportValidationResponseDtoSerializer();
}

class _$BulkImportValidationResponseDtoSerializer
    implements PrimitiveSerializer<BulkImportValidationResponseDto> {
  @override
  final Iterable<Type> types = const [
    BulkImportValidationResponseDto,
    _$BulkImportValidationResponseDto,
  ];

  @override
  final String wireName = r'BulkImportValidationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkImportValidationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'valid';
    yield serializers.serialize(
      object.valid,
      specifiedType: const FullType(bool),
    );
    yield r'totalRows';
    yield serializers.serialize(
      object.totalRows,
      specifiedType: const FullType(num),
    );
    yield r'validRows';
    yield serializers.serialize(
      object.validRows,
      specifiedType: const FullType(num),
    );
    yield r'invalidRows';
    yield serializers.serialize(
      object.invalidRows,
      specifiedType: const FullType(num),
    );
    yield r'errors';
    yield serializers.serialize(
      object.errors,
      specifiedType: const FullType(BuiltList, [
        FullType(BulkImportIssueResponseDto),
      ]),
    );
    yield r'duplicates';
    yield serializers.serialize(
      object.duplicates,
      specifiedType: const FullType(BuiltList, [
        FullType(BulkImportDuplicateResponseDto),
      ]),
    );
    yield r'warnings';
    yield serializers.serialize(
      object.warnings,
      specifiedType: const FullType(BuiltList, [
        FullType(BulkImportIssueResponseDto),
      ]),
    );
    yield r'errorsTotal';
    yield serializers.serialize(
      object.errorsTotal,
      specifiedType: const FullType(num),
    );
    yield r'warningsTotal';
    yield serializers.serialize(
      object.warningsTotal,
      specifiedType: const FullType(num),
    );
    yield r'errorsTruncated';
    yield serializers.serialize(
      object.errorsTruncated,
      specifiedType: const FullType(bool),
    );
    yield r'warningsTruncated';
    yield serializers.serialize(
      object.warningsTruncated,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkImportValidationResponseDto object, {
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
    required BulkImportValidationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'valid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.valid = valueDes;
          break;
        case r'totalRows':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalRows = valueDes;
          break;
        case r'validRows':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.validRows = valueDes;
          break;
        case r'invalidRows':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.invalidRows = valueDes;
          break;
        case r'errors':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BulkImportIssueResponseDto),
                    ]),
                  )
                  as BuiltList<BulkImportIssueResponseDto>;
          result.errors.replace(valueDes);
          break;
        case r'duplicates':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BulkImportDuplicateResponseDto),
                    ]),
                  )
                  as BuiltList<BulkImportDuplicateResponseDto>;
          result.duplicates.replace(valueDes);
          break;
        case r'warnings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BulkImportIssueResponseDto),
                    ]),
                  )
                  as BuiltList<BulkImportIssueResponseDto>;
          result.warnings.replace(valueDes);
          break;
        case r'errorsTotal':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.errorsTotal = valueDes;
          break;
        case r'warningsTotal':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.warningsTotal = valueDes;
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
        case r'warningsTruncated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.warningsTruncated = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkImportValidationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkImportValidationResponseDtoBuilder();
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

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_statement_export_dto.g.dart';

/// RecordBoundaryStatementExportDto
///
/// Properties:
/// * [cohortId] - meta.cohortId of the first page; a cohort that changed is refused with FINANCE.STATEMENT.COHORT_STALE
/// * [sourceVersion] - meta.sourceVersion of the first page
/// * [currency] - Show only this ISO 4217 currency group; never converts
/// * [intentId] - Client intent; bound with the Idempotency-Key header
@BuiltValue()
abstract class RecordBoundaryStatementExportDto
    implements
        Built<
          RecordBoundaryStatementExportDto,
          RecordBoundaryStatementExportDtoBuilder
        > {
  /// meta.cohortId of the first page; a cohort that changed is refused with FINANCE.STATEMENT.COHORT_STALE
  @BuiltValueField(wireName: r'cohort_id')
  String? get cohortId;

  /// meta.sourceVersion of the first page
  @BuiltValueField(wireName: r'source_version')
  String? get sourceVersion;

  /// Show only this ISO 4217 currency group; never converts
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// Client intent; bound with the Idempotency-Key header
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordBoundaryStatementExportDto._();

  factory RecordBoundaryStatementExportDto([
    void updates(RecordBoundaryStatementExportDtoBuilder b),
  ]) = _$RecordBoundaryStatementExportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryStatementExportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryStatementExportDto> get serializer =>
      _$RecordBoundaryStatementExportDtoSerializer();
}

class _$RecordBoundaryStatementExportDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryStatementExportDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryStatementExportDto,
    _$RecordBoundaryStatementExportDto,
  ];

  @override
  final String wireName = r'RecordBoundaryStatementExportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryStatementExportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.cohortId != null) {
      yield r'cohort_id';
      yield serializers.serialize(
        object.cohortId,
        specifiedType: const FullType(String),
      );
    }
    if (object.sourceVersion != null) {
      yield r'source_version';
      yield serializers.serialize(
        object.sourceVersion,
        specifiedType: const FullType(String),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryStatementExportDto object, {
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
    required RecordBoundaryStatementExportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'source_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceVersion = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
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
  RecordBoundaryStatementExportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryStatementExportDtoBuilder();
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

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/record_boundary_statement_currency_total_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/record_boundary_statement_export_rows_dto.dart';
import 'package:brightpath_api/src/model/record_boundary_statement_cohort_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_statement_export_response_dto.g.dart';

/// RecordBoundaryStatementExportResponseDto
///
/// Properties:
/// * [data]
/// * [totals]
/// * [meta]
@BuiltValue()
abstract class RecordBoundaryStatementExportResponseDto
    implements
        Built<
          RecordBoundaryStatementExportResponseDto,
          RecordBoundaryStatementExportResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  RecordBoundaryStatementExportRowsDto get data;

  @BuiltValueField(wireName: r'totals')
  BuiltList<RecordBoundaryStatementCurrencyTotalDto> get totals;

  @BuiltValueField(wireName: r'meta')
  RecordBoundaryStatementCohortMetaDto get meta;

  RecordBoundaryStatementExportResponseDto._();

  factory RecordBoundaryStatementExportResponseDto([
    void updates(RecordBoundaryStatementExportResponseDtoBuilder b),
  ]) = _$RecordBoundaryStatementExportResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryStatementExportResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryStatementExportResponseDto> get serializer =>
      _$RecordBoundaryStatementExportResponseDtoSerializer();
}

class _$RecordBoundaryStatementExportResponseDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryStatementExportResponseDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryStatementExportResponseDto,
    _$RecordBoundaryStatementExportResponseDto,
  ];

  @override
  final String wireName = r'RecordBoundaryStatementExportResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryStatementExportResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(RecordBoundaryStatementExportRowsDto),
    );
    yield r'totals';
    yield serializers.serialize(
      object.totals,
      specifiedType: const FullType(BuiltList, [
        FullType(RecordBoundaryStatementCurrencyTotalDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(RecordBoundaryStatementCohortMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryStatementExportResponseDto object, {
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
    required RecordBoundaryStatementExportResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundaryStatementExportRowsDto,
                    ),
                  )
                  as RecordBoundaryStatementExportRowsDto;
          result.data.replace(valueDes);
          break;
        case r'totals':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RecordBoundaryStatementCurrencyTotalDto),
                    ]),
                  )
                  as BuiltList<RecordBoundaryStatementCurrencyTotalDto>;
          result.totals.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundaryStatementCohortMetaDto,
                    ),
                  )
                  as RecordBoundaryStatementCohortMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryStatementExportResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryStatementExportResponseDtoBuilder();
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

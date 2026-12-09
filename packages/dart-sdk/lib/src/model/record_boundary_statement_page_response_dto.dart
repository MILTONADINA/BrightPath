//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/record_boundary_statement_currency_total_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/record_boundary_statement_page_info_dto.dart';
import 'package:brightpath_api/src/model/record_boundary_statement_cohort_meta_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_statement_page_response_dto.g.dart';

/// RecordBoundaryStatementPageResponseDto
///
/// Properties:
/// * [data] - Rows of the requested kind, exact money strings with row currency
/// * [totals] - Cohort-wide totals per currency; never a page subtotal, never summed across currencies
/// * [page]
/// * [meta]
@BuiltValue()
abstract class RecordBoundaryStatementPageResponseDto
    implements
        Built<
          RecordBoundaryStatementPageResponseDto,
          RecordBoundaryStatementPageResponseDtoBuilder
        > {
  /// Rows of the requested kind, exact money strings with row currency
  @BuiltValueField(wireName: r'data')
  BuiltList<JsonObject> get data;

  /// Cohort-wide totals per currency; never a page subtotal, never summed across currencies
  @BuiltValueField(wireName: r'totals')
  BuiltList<RecordBoundaryStatementCurrencyTotalDto> get totals;

  @BuiltValueField(wireName: r'page')
  RecordBoundaryStatementPageInfoDto get page;

  @BuiltValueField(wireName: r'meta')
  RecordBoundaryStatementCohortMetaDto get meta;

  RecordBoundaryStatementPageResponseDto._();

  factory RecordBoundaryStatementPageResponseDto([
    void updates(RecordBoundaryStatementPageResponseDtoBuilder b),
  ]) = _$RecordBoundaryStatementPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryStatementPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryStatementPageResponseDto> get serializer =>
      _$RecordBoundaryStatementPageResponseDtoSerializer();
}

class _$RecordBoundaryStatementPageResponseDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryStatementPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryStatementPageResponseDto,
    _$RecordBoundaryStatementPageResponseDto,
  ];

  @override
  final String wireName = r'RecordBoundaryStatementPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryStatementPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    yield r'totals';
    yield serializers.serialize(
      object.totals,
      specifiedType: const FullType(BuiltList, [
        FullType(RecordBoundaryStatementCurrencyTotalDto),
      ]),
    );
    yield r'page';
    yield serializers.serialize(
      object.page,
      specifiedType: const FullType(RecordBoundaryStatementPageInfoDto),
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
    RecordBoundaryStatementPageResponseDto object, {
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
    required RecordBoundaryStatementPageResponseDtoBuilder result,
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
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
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
        case r'page':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundaryStatementPageInfoDto,
                    ),
                  )
                  as RecordBoundaryStatementPageInfoDto;
          result.page.replace(valueDes);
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
  RecordBoundaryStatementPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryStatementPageResponseDtoBuilder();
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

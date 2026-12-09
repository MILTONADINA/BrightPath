//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_statement_cohort_meta_dto.g.dart';

/// RecordBoundaryStatementCohortMetaDto
///
/// Properties:
/// * [asOf]
/// * [cohortId]
/// * [sourceVersion]
/// * [currencies]
/// * [currencyFilter]
/// * [coverage] - Always { capped: false, estimated: false }: the cohort is complete
/// * [authorization] - { scope: 'school' | 'tenant' }
@BuiltValue()
abstract class RecordBoundaryStatementCohortMetaDto
    implements
        Built<
          RecordBoundaryStatementCohortMetaDto,
          RecordBoundaryStatementCohortMetaDtoBuilder
        > {
  @BuiltValueField(wireName: r'asOf')
  DateTime get asOf;

  @BuiltValueField(wireName: r'cohortId')
  String get cohortId;

  @BuiltValueField(wireName: r'sourceVersion')
  String get sourceVersion;

  @BuiltValueField(wireName: r'currencies')
  BuiltList<String> get currencies;

  @BuiltValueField(wireName: r'currencyFilter')
  String? get currencyFilter;

  /// Always { capped: false, estimated: false }: the cohort is complete
  @BuiltValueField(wireName: r'coverage')
  JsonObject get coverage;

  /// { scope: 'school' | 'tenant' }
  @BuiltValueField(wireName: r'authorization')
  JsonObject get authorization;

  RecordBoundaryStatementCohortMetaDto._();

  factory RecordBoundaryStatementCohortMetaDto([
    void updates(RecordBoundaryStatementCohortMetaDtoBuilder b),
  ]) = _$RecordBoundaryStatementCohortMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryStatementCohortMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryStatementCohortMetaDto> get serializer =>
      _$RecordBoundaryStatementCohortMetaDtoSerializer();
}

class _$RecordBoundaryStatementCohortMetaDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryStatementCohortMetaDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryStatementCohortMetaDto,
    _$RecordBoundaryStatementCohortMetaDto,
  ];

  @override
  final String wireName = r'RecordBoundaryStatementCohortMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryStatementCohortMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'asOf';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(DateTime),
    );
    yield r'cohortId';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'sourceVersion';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(String),
    );
    yield r'currencies';
    yield serializers.serialize(
      object.currencies,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'currencyFilter';
    yield object.currencyFilter == null
        ? null
        : serializers.serialize(
            object.currencyFilter,
            specifiedType: const FullType.nullable(String),
          );
    yield r'coverage';
    yield serializers.serialize(
      object.coverage,
      specifiedType: const FullType(JsonObject),
    );
    yield r'authorization';
    yield serializers.serialize(
      object.authorization,
      specifiedType: const FullType(JsonObject),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryStatementCohortMetaDto object, {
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
    required RecordBoundaryStatementCohortMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'asOf':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.asOf = valueDes;
          break;
        case r'cohortId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'sourceVersion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceVersion = valueDes;
          break;
        case r'currencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.currencies.replace(valueDes);
          break;
        case r'currencyFilter':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currencyFilter = valueDes;
          break;
        case r'coverage':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.coverage = valueDes;
          break;
        case r'authorization':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.authorization = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryStatementCohortMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryStatementCohortMetaDtoBuilder();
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

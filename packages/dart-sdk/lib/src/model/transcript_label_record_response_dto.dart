//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_label_record_response_dto.g.dart';

/// TranscriptLabelRecordResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [requestId]
/// * [intentId]
/// * [scope]
/// * [authenticity]
/// * [asOf]
/// * [completenessRuleSatisfied]
/// * [pendingResults]
/// * [appealedResults]
/// * [omittedResults]
/// * [recordedBy]
/// * [recordedAt]
@BuiltValue()
abstract class TranscriptLabelRecordResponseDto
    implements
        Built<
          TranscriptLabelRecordResponseDto,
          TranscriptLabelRecordResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'request_id')
  String get requestId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'scope')
  TranscriptLabelRecordResponseDtoScopeEnum get scope;
  // enum scopeEnum {  interim,  final,  };

  @BuiltValueField(wireName: r'authenticity')
  TranscriptLabelRecordResponseDtoAuthenticityEnum get authenticity;
  // enum authenticityEnum {  official,  unofficial,  };

  @BuiltValueField(wireName: r'as_of')
  DateTime? get asOf;

  @BuiltValueField(wireName: r'completeness_rule_satisfied')
  bool get completenessRuleSatisfied;

  @BuiltValueField(wireName: r'pending_results')
  BuiltList<String> get pendingResults;

  @BuiltValueField(wireName: r'appealed_results')
  BuiltList<String> get appealedResults;

  @BuiltValueField(wireName: r'omitted_results')
  BuiltList<String> get omittedResults;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  TranscriptLabelRecordResponseDto._();

  factory TranscriptLabelRecordResponseDto([
    void updates(TranscriptLabelRecordResponseDtoBuilder b),
  ]) = _$TranscriptLabelRecordResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptLabelRecordResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptLabelRecordResponseDto> get serializer =>
      _$TranscriptLabelRecordResponseDtoSerializer();
}

class _$TranscriptLabelRecordResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptLabelRecordResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptLabelRecordResponseDto,
    _$TranscriptLabelRecordResponseDto,
  ];

  @override
  final String wireName = r'TranscriptLabelRecordResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptLabelRecordResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'request_id';
    yield serializers.serialize(
      object.requestId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'scope';
    yield serializers.serialize(
      object.scope,
      specifiedType: const FullType(TranscriptLabelRecordResponseDtoScopeEnum),
    );
    yield r'authenticity';
    yield serializers.serialize(
      object.authenticity,
      specifiedType: const FullType(
        TranscriptLabelRecordResponseDtoAuthenticityEnum,
      ),
    );
    yield r'as_of';
    yield object.asOf == null
        ? null
        : serializers.serialize(
            object.asOf,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'completeness_rule_satisfied';
    yield serializers.serialize(
      object.completenessRuleSatisfied,
      specifiedType: const FullType(bool),
    );
    yield r'pending_results';
    yield serializers.serialize(
      object.pendingResults,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'appealed_results';
    yield serializers.serialize(
      object.appealedResults,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'omitted_results';
    yield serializers.serialize(
      object.omittedResults,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
      specifiedType: const FullType(String),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptLabelRecordResponseDto object, {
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
    required TranscriptLabelRecordResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestId = valueDes;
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
        case r'scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptLabelRecordResponseDtoScopeEnum,
                    ),
                  )
                  as TranscriptLabelRecordResponseDtoScopeEnum;
          result.scope = valueDes;
          break;
        case r'authenticity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptLabelRecordResponseDtoAuthenticityEnum,
                    ),
                  )
                  as TranscriptLabelRecordResponseDtoAuthenticityEnum;
          result.authenticity = valueDes;
          break;
        case r'as_of':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.asOf = valueDes;
          break;
        case r'completeness_rule_satisfied':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.completenessRuleSatisfied = valueDes;
          break;
        case r'pending_results':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.pendingResults.replace(valueDes);
          break;
        case r'appealed_results':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.appealedResults.replace(valueDes);
          break;
        case r'omitted_results':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.omittedResults.replace(valueDes);
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedBy = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptLabelRecordResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptLabelRecordResponseDtoBuilder();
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

class TranscriptLabelRecordResponseDtoScopeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'interim')
  static const TranscriptLabelRecordResponseDtoScopeEnum interim =
      _$transcriptLabelRecordResponseDtoScopeEnum_interim;
  @BuiltValueEnumConst(wireName: r'final')
  static const TranscriptLabelRecordResponseDtoScopeEnum final_ =
      _$transcriptLabelRecordResponseDtoScopeEnum_final_;

  static Serializer<TranscriptLabelRecordResponseDtoScopeEnum> get serializer =>
      _$transcriptLabelRecordResponseDtoScopeEnumSerializer;

  const TranscriptLabelRecordResponseDtoScopeEnum._(String name) : super(name);

  static BuiltSet<TranscriptLabelRecordResponseDtoScopeEnum> get values =>
      _$transcriptLabelRecordResponseDtoScopeEnumValues;
  static TranscriptLabelRecordResponseDtoScopeEnum valueOf(String name) =>
      _$transcriptLabelRecordResponseDtoScopeEnumValueOf(name);
}

class TranscriptLabelRecordResponseDtoAuthenticityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'official')
  static const TranscriptLabelRecordResponseDtoAuthenticityEnum official =
      _$transcriptLabelRecordResponseDtoAuthenticityEnum_official;
  @BuiltValueEnumConst(wireName: r'unofficial')
  static const TranscriptLabelRecordResponseDtoAuthenticityEnum unofficial =
      _$transcriptLabelRecordResponseDtoAuthenticityEnum_unofficial;

  static Serializer<TranscriptLabelRecordResponseDtoAuthenticityEnum>
  get serializer =>
      _$transcriptLabelRecordResponseDtoAuthenticityEnumSerializer;

  const TranscriptLabelRecordResponseDtoAuthenticityEnum._(String name)
    : super(name);

  static BuiltSet<TranscriptLabelRecordResponseDtoAuthenticityEnum>
  get values => _$transcriptLabelRecordResponseDtoAuthenticityEnumValues;
  static TranscriptLabelRecordResponseDtoAuthenticityEnum valueOf(
    String name,
  ) => _$transcriptLabelRecordResponseDtoAuthenticityEnumValueOf(name);
}

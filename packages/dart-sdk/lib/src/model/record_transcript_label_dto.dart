//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/transcript_label_result_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_transcript_label_dto.g.dart';

/// RecordTranscriptLabelDto
///
/// Properties:
/// * [intentId] - Client idempotency key. A retry with the same key returns the same label record.
/// * [scope]
/// * [authenticity]
/// * [asOf] - Exact as-of boundary; required for an interim transcript
/// * [completenessRuleSatisfied] - Whether the issuer completeness rule is satisfied. Required true for final.
/// * [results]
@BuiltValue()
abstract class RecordTranscriptLabelDto
    implements
        Built<RecordTranscriptLabelDto, RecordTranscriptLabelDtoBuilder> {
  /// Client idempotency key. A retry with the same key returns the same label record.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'scope')
  RecordTranscriptLabelDtoScopeEnum get scope;
  // enum scopeEnum {  interim,  final,  };

  @BuiltValueField(wireName: r'authenticity')
  RecordTranscriptLabelDtoAuthenticityEnum get authenticity;
  // enum authenticityEnum {  official,  unofficial,  };

  /// Exact as-of boundary; required for an interim transcript
  @BuiltValueField(wireName: r'as_of')
  DateTime? get asOf;

  /// Whether the issuer completeness rule is satisfied. Required true for final.
  @BuiltValueField(wireName: r'completeness_rule_satisfied')
  bool get completenessRuleSatisfied;

  @BuiltValueField(wireName: r'results')
  BuiltList<TranscriptLabelResultDto> get results;

  RecordTranscriptLabelDto._();

  factory RecordTranscriptLabelDto([
    void updates(RecordTranscriptLabelDtoBuilder b),
  ]) = _$RecordTranscriptLabelDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordTranscriptLabelDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordTranscriptLabelDto> get serializer =>
      _$RecordTranscriptLabelDtoSerializer();
}

class _$RecordTranscriptLabelDtoSerializer
    implements PrimitiveSerializer<RecordTranscriptLabelDto> {
  @override
  final Iterable<Type> types = const [
    RecordTranscriptLabelDto,
    _$RecordTranscriptLabelDto,
  ];

  @override
  final String wireName = r'RecordTranscriptLabelDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordTranscriptLabelDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'scope';
    yield serializers.serialize(
      object.scope,
      specifiedType: const FullType(RecordTranscriptLabelDtoScopeEnum),
    );
    yield r'authenticity';
    yield serializers.serialize(
      object.authenticity,
      specifiedType: const FullType(RecordTranscriptLabelDtoAuthenticityEnum),
    );
    if (object.asOf != null) {
      yield r'as_of';
      yield serializers.serialize(
        object.asOf,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    yield r'completeness_rule_satisfied';
    yield serializers.serialize(
      object.completenessRuleSatisfied,
      specifiedType: const FullType(bool),
    );
    yield r'results';
    yield serializers.serialize(
      object.results,
      specifiedType: const FullType(BuiltList, [
        FullType(TranscriptLabelResultDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordTranscriptLabelDto object, {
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
    required RecordTranscriptLabelDtoBuilder result,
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
        case r'scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordTranscriptLabelDtoScopeEnum,
                    ),
                  )
                  as RecordTranscriptLabelDtoScopeEnum;
          result.scope = valueDes;
          break;
        case r'authenticity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordTranscriptLabelDtoAuthenticityEnum,
                    ),
                  )
                  as RecordTranscriptLabelDtoAuthenticityEnum;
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
        case r'results':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TranscriptLabelResultDto),
                    ]),
                  )
                  as BuiltList<TranscriptLabelResultDto>;
          result.results.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordTranscriptLabelDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordTranscriptLabelDtoBuilder();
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

class RecordTranscriptLabelDtoScopeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'interim')
  static const RecordTranscriptLabelDtoScopeEnum interim =
      _$recordTranscriptLabelDtoScopeEnum_interim;
  @BuiltValueEnumConst(wireName: r'final')
  static const RecordTranscriptLabelDtoScopeEnum final_ =
      _$recordTranscriptLabelDtoScopeEnum_final_;

  static Serializer<RecordTranscriptLabelDtoScopeEnum> get serializer =>
      _$recordTranscriptLabelDtoScopeEnumSerializer;

  const RecordTranscriptLabelDtoScopeEnum._(String name) : super(name);

  static BuiltSet<RecordTranscriptLabelDtoScopeEnum> get values =>
      _$recordTranscriptLabelDtoScopeEnumValues;
  static RecordTranscriptLabelDtoScopeEnum valueOf(String name) =>
      _$recordTranscriptLabelDtoScopeEnumValueOf(name);
}

class RecordTranscriptLabelDtoAuthenticityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'official')
  static const RecordTranscriptLabelDtoAuthenticityEnum official =
      _$recordTranscriptLabelDtoAuthenticityEnum_official;
  @BuiltValueEnumConst(wireName: r'unofficial')
  static const RecordTranscriptLabelDtoAuthenticityEnum unofficial =
      _$recordTranscriptLabelDtoAuthenticityEnum_unofficial;

  static Serializer<RecordTranscriptLabelDtoAuthenticityEnum> get serializer =>
      _$recordTranscriptLabelDtoAuthenticityEnumSerializer;

  const RecordTranscriptLabelDtoAuthenticityEnum._(String name) : super(name);

  static BuiltSet<RecordTranscriptLabelDtoAuthenticityEnum> get values =>
      _$recordTranscriptLabelDtoAuthenticityEnumValues;
  static RecordTranscriptLabelDtoAuthenticityEnum valueOf(String name) =>
      _$recordTranscriptLabelDtoAuthenticityEnumValueOf(name);
}

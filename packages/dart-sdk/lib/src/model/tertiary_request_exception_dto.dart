//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_request_exception_dto.g.dart';

/// TertiaryRequestExceptionDto
///
/// Properties:
/// * [intentId]
/// * [learnerId]
/// * [examRef]
/// * [examVersion]
/// * [ruleId] - Approved ELIGIBILITY rule version the exception binds
/// * [exceptionPolicyId] - Approved EXCEPTION policy version
/// * [reason]
/// * [evidenceRefs]
/// * [expiresAt] - Required; an exception never lasts indefinitely
/// * [supersedesId] - Exception this one supersedes (lineage)
@BuiltValue()
abstract class TertiaryRequestExceptionDto
    implements
        Built<TertiaryRequestExceptionDto, TertiaryRequestExceptionDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'exam_ref')
  String get examRef;

  @BuiltValueField(wireName: r'exam_version')
  num get examVersion;

  /// Approved ELIGIBILITY rule version the exception binds
  @BuiltValueField(wireName: r'rule_id')
  String get ruleId;

  /// Approved EXCEPTION policy version
  @BuiltValueField(wireName: r'exception_policy_id')
  String get exceptionPolicyId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidence_refs')
  BuiltList<String> get evidenceRefs;

  /// Required; an exception never lasts indefinitely
  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  /// Exception this one supersedes (lineage)
  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  TertiaryRequestExceptionDto._();

  factory TertiaryRequestExceptionDto([
    void updates(TertiaryRequestExceptionDtoBuilder b),
  ]) = _$TertiaryRequestExceptionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRequestExceptionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRequestExceptionDto> get serializer =>
      _$TertiaryRequestExceptionDtoSerializer();
}

class _$TertiaryRequestExceptionDtoSerializer
    implements PrimitiveSerializer<TertiaryRequestExceptionDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRequestExceptionDto,
    _$TertiaryRequestExceptionDto,
  ];

  @override
  final String wireName = r'TertiaryRequestExceptionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRequestExceptionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'exam_ref';
    yield serializers.serialize(
      object.examRef,
      specifiedType: const FullType(String),
    );
    yield r'exam_version';
    yield serializers.serialize(
      object.examVersion,
      specifiedType: const FullType(num),
    );
    yield r'rule_id';
    yield serializers.serialize(
      object.ruleId,
      specifiedType: const FullType(String),
    );
    yield r'exception_policy_id';
    yield serializers.serialize(
      object.exceptionPolicyId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidence_refs';
    yield serializers.serialize(
      object.evidenceRefs,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRequestExceptionDto object, {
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
    required TertiaryRequestExceptionDtoBuilder result,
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
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'exam_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examRef = valueDes;
          break;
        case r'exam_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.examVersion = valueDes;
          break;
        case r'rule_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ruleId = valueDes;
          break;
        case r'exception_policy_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exceptionPolicyId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'evidence_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.evidenceRefs.replace(valueDes);
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRequestExceptionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRequestExceptionDtoBuilder();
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

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'issue_decision_dto.g.dart';

/// IssueDecisionDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [defenceRecordId] - The defence record the decision is issued on
/// * [label] - Decision label; must be in the bound vocabulary version
/// * [reasons] - Reasons for the decision (at least one)
@BuiltValue()
abstract class IssueDecisionDto
    implements Built<IssueDecisionDto, IssueDecisionDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The defence record the decision is issued on
  @BuiltValueField(wireName: r'defence_record_id')
  String get defenceRecordId;

  /// Decision label; must be in the bound vocabulary version
  @BuiltValueField(wireName: r'label')
  String get label;

  /// Reasons for the decision (at least one)
  @BuiltValueField(wireName: r'reasons')
  BuiltList<String> get reasons;

  IssueDecisionDto._();

  factory IssueDecisionDto([void updates(IssueDecisionDtoBuilder b)]) =
      _$IssueDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IssueDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IssueDecisionDto> get serializer =>
      _$IssueDecisionDtoSerializer();
}

class _$IssueDecisionDtoSerializer
    implements PrimitiveSerializer<IssueDecisionDto> {
  @override
  final Iterable<Type> types = const [IssueDecisionDto, _$IssueDecisionDto];

  @override
  final String wireName = r'IssueDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IssueDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'defence_record_id';
    yield serializers.serialize(
      object.defenceRecordId,
      specifiedType: const FullType(String),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IssueDecisionDto object, {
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
    required IssueDecisionDtoBuilder result,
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
        case r'defence_record_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.defenceRecordId = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.label = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.reasons.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IssueDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IssueDecisionDtoBuilder();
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

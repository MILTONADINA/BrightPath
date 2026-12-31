//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_governed_review_view.g.dart';

/// TvetGovernedReviewView
///
/// Properties:
/// * [id]
/// * [submissionId]
/// * [decision]
@BuiltValue()
abstract class TvetGovernedReviewView
    implements Built<TvetGovernedReviewView, TvetGovernedReviewViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'submission_id')
  String get submissionId;

  @BuiltValueField(wireName: r'decision')
  TvetGovernedReviewViewDecisionEnum get decision;
  // enum decisionEnum {  approve,  reject,  };

  TvetGovernedReviewView._();

  factory TvetGovernedReviewView(
          [void updates(TvetGovernedReviewViewBuilder b)]) =
      _$TvetGovernedReviewView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetGovernedReviewViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetGovernedReviewView> get serializer =>
      _$TvetGovernedReviewViewSerializer();
}

class _$TvetGovernedReviewViewSerializer
    implements PrimitiveSerializer<TvetGovernedReviewView> {
  @override
  final Iterable<Type> types = const [
    TvetGovernedReviewView,
    _$TvetGovernedReviewView
  ];

  @override
  final String wireName = r'TvetGovernedReviewView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetGovernedReviewView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'submission_id';
    yield serializers.serialize(
      object.submissionId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(TvetGovernedReviewViewDecisionEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetGovernedReviewView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required TvetGovernedReviewViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'submission_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.submissionId = valueDes;
          break;
        case r'decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TvetGovernedReviewViewDecisionEnum),
          ) as TvetGovernedReviewViewDecisionEnum;
          result.decision = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetGovernedReviewView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetGovernedReviewViewBuilder();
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

class TvetGovernedReviewViewDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approve')
  static const TvetGovernedReviewViewDecisionEnum approve =
      _$tvetGovernedReviewViewDecisionEnum_approve;
  @BuiltValueEnumConst(wireName: r'reject')
  static const TvetGovernedReviewViewDecisionEnum reject =
      _$tvetGovernedReviewViewDecisionEnum_reject;

  static Serializer<TvetGovernedReviewViewDecisionEnum> get serializer =>
      _$tvetGovernedReviewViewDecisionEnumSerializer;

  const TvetGovernedReviewViewDecisionEnum._(String name) : super(name);

  static BuiltSet<TvetGovernedReviewViewDecisionEnum> get values =>
      _$tvetGovernedReviewViewDecisionEnumValues;
  static TvetGovernedReviewViewDecisionEnum valueOf(String name) =>
      _$tvetGovernedReviewViewDecisionEnumValueOf(name);
}

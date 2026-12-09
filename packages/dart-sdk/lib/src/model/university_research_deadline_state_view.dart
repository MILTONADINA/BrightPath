//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_deadline_state_view.g.dart';

/// UniversityResearchDeadlineStateView
///
/// Properties:
/// * [intervalId]
/// * [deadlineDay]
/// * [state] - Null when the school timezone cannot be resolved
/// * [ruleReviewRequired]
@BuiltValue()
abstract class UniversityResearchDeadlineStateView
    implements
        Built<
          UniversityResearchDeadlineStateView,
          UniversityResearchDeadlineStateViewBuilder
        > {
  @BuiltValueField(wireName: r'interval_id')
  String get intervalId;

  @BuiltValueField(wireName: r'deadline_day')
  Date get deadlineDay;

  /// Null when the school timezone cannot be resolved
  @BuiltValueField(wireName: r'state')
  UniversityResearchDeadlineStateViewStateEnum? get state;
  // enum stateEnum {  before_deadline,  on_deadline_day,  after_deadline,  };

  @BuiltValueField(wireName: r'rule_review_required')
  bool get ruleReviewRequired;

  UniversityResearchDeadlineStateView._();

  factory UniversityResearchDeadlineStateView([
    void updates(UniversityResearchDeadlineStateViewBuilder b),
  ]) = _$UniversityResearchDeadlineStateView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchDeadlineStateViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchDeadlineStateView> get serializer =>
      _$UniversityResearchDeadlineStateViewSerializer();
}

class _$UniversityResearchDeadlineStateViewSerializer
    implements PrimitiveSerializer<UniversityResearchDeadlineStateView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchDeadlineStateView,
    _$UniversityResearchDeadlineStateView,
  ];

  @override
  final String wireName = r'UniversityResearchDeadlineStateView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchDeadlineStateView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'interval_id';
    yield serializers.serialize(
      object.intervalId,
      specifiedType: const FullType(String),
    );
    yield r'deadline_day';
    yield serializers.serialize(
      object.deadlineDay,
      specifiedType: const FullType(Date),
    );
    yield r'state';
    yield object.state == null
        ? null
        : serializers.serialize(
            object.state,
            specifiedType: const FullType.nullable(
              UniversityResearchDeadlineStateViewStateEnum,
            ),
          );
    yield r'rule_review_required';
    yield serializers.serialize(
      object.ruleReviewRequired,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchDeadlineStateView object, {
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
    required UniversityResearchDeadlineStateViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'interval_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intervalId = valueDes;
          break;
        case r'deadline_day':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.deadlineDay = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      UniversityResearchDeadlineStateViewStateEnum,
                    ),
                  )
                  as UniversityResearchDeadlineStateViewStateEnum?;
          if (valueDes == null) continue;
          result.state = valueDes;
          break;
        case r'rule_review_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.ruleReviewRequired = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchDeadlineStateView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchDeadlineStateViewBuilder();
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

class UniversityResearchDeadlineStateViewStateEnum extends EnumClass {
  /// Null when the school timezone cannot be resolved
  @BuiltValueEnumConst(wireName: r'before_deadline')
  static const UniversityResearchDeadlineStateViewStateEnum beforeDeadline =
      _$universityResearchDeadlineStateViewStateEnum_beforeDeadline;

  /// Null when the school timezone cannot be resolved
  @BuiltValueEnumConst(wireName: r'on_deadline_day')
  static const UniversityResearchDeadlineStateViewStateEnum onDeadlineDay =
      _$universityResearchDeadlineStateViewStateEnum_onDeadlineDay;

  /// Null when the school timezone cannot be resolved
  @BuiltValueEnumConst(wireName: r'after_deadline')
  static const UniversityResearchDeadlineStateViewStateEnum afterDeadline =
      _$universityResearchDeadlineStateViewStateEnum_afterDeadline;

  static Serializer<UniversityResearchDeadlineStateViewStateEnum>
  get serializer => _$universityResearchDeadlineStateViewStateEnumSerializer;

  const UniversityResearchDeadlineStateViewStateEnum._(String name)
    : super(name);

  static BuiltSet<UniversityResearchDeadlineStateViewStateEnum> get values =>
      _$universityResearchDeadlineStateViewStateEnumValues;
  static UniversityResearchDeadlineStateViewStateEnum valueOf(String name) =>
      _$universityResearchDeadlineStateViewStateEnumValueOf(name);
}

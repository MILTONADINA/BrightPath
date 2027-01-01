//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_decision_list_item_view.g.dart';

/// ResearchDecisionListItemView
///
/// Properties:
/// * [id]
/// * [action]
/// * [resourceId]
/// * [subjectUserId]
/// * [subjectName]
/// * [projectId]
/// * [projectTitle]
/// * [capability]
/// * [validFrom]
/// * [validTo]
/// * [ended] - An ending or revocation is recorded.
@BuiltValue()
abstract class ResearchDecisionListItemView
    implements
        Built<ResearchDecisionListItemView,
            ResearchDecisionListItemViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'action')
  String get action;

  @BuiltValueField(wireName: r'resource_id')
  String get resourceId;

  @BuiltValueField(wireName: r'subject_user_id')
  String get subjectUserId;

  @BuiltValueField(wireName: r'subject_name')
  String? get subjectName;

  @BuiltValueField(wireName: r'project_id')
  String? get projectId;

  @BuiltValueField(wireName: r'project_title')
  String? get projectTitle;

  @BuiltValueField(wireName: r'capability')
  String? get capability;

  @BuiltValueField(wireName: r'valid_from')
  DateTime get validFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime get validTo;

  /// An ending or revocation is recorded.
  @BuiltValueField(wireName: r'ended')
  bool get ended;

  ResearchDecisionListItemView._();

  factory ResearchDecisionListItemView(
          [void updates(ResearchDecisionListItemViewBuilder b)]) =
      _$ResearchDecisionListItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchDecisionListItemViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchDecisionListItemView> get serializer =>
      _$ResearchDecisionListItemViewSerializer();
}

class _$ResearchDecisionListItemViewSerializer
    implements PrimitiveSerializer<ResearchDecisionListItemView> {
  @override
  final Iterable<Type> types = const [
    ResearchDecisionListItemView,
    _$ResearchDecisionListItemView
  ];

  @override
  final String wireName = r'ResearchDecisionListItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchDecisionListItemView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(String),
    );
    yield r'resource_id';
    yield serializers.serialize(
      object.resourceId,
      specifiedType: const FullType(String),
    );
    yield r'subject_user_id';
    yield serializers.serialize(
      object.subjectUserId,
      specifiedType: const FullType(String),
    );
    yield r'subject_name';
    yield object.subjectName == null
        ? null
        : serializers.serialize(
            object.subjectName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'project_id';
    yield object.projectId == null
        ? null
        : serializers.serialize(
            object.projectId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'project_title';
    yield object.projectTitle == null
        ? null
        : serializers.serialize(
            object.projectTitle,
            specifiedType: const FullType.nullable(String),
          );
    yield r'capability';
    yield object.capability == null
        ? null
        : serializers.serialize(
            object.capability,
            specifiedType: const FullType.nullable(String),
          );
    yield r'valid_from';
    yield serializers.serialize(
      object.validFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'valid_to';
    yield serializers.serialize(
      object.validTo,
      specifiedType: const FullType(DateTime),
    );
    yield r'ended';
    yield serializers.serialize(
      object.ended,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchDecisionListItemView object, {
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
    required ResearchDecisionListItemViewBuilder result,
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
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.action = valueDes;
          break;
        case r'resource_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.resourceId = valueDes;
          break;
        case r'subject_user_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectUserId = valueDes;
          break;
        case r'subject_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.subjectName = valueDes;
          break;
        case r'project_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.projectId = valueDes;
          break;
        case r'project_title':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.projectTitle = valueDes;
          break;
        case r'capability':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.capability = valueDes;
          break;
        case r'valid_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.validFrom = valueDes;
          break;
        case r'valid_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.validTo = valueDes;
          break;
        case r'ended':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.ended = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchDecisionListItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchDecisionListItemViewBuilder();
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

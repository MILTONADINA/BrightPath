//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'published_prerequisite_kinds_view.g.dart';

/// PublishedPrerequisiteKindsView
///
/// Properties:
/// * [organizationId]
/// * [policyVersionId]
/// * [prerequisiteKinds]
@BuiltValue()
abstract class PublishedPrerequisiteKindsView
    implements
        Built<PublishedPrerequisiteKindsView,
            PublishedPrerequisiteKindsViewBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'prerequisite_kinds')
  BuiltList<String> get prerequisiteKinds;

  PublishedPrerequisiteKindsView._();

  factory PublishedPrerequisiteKindsView(
          [void updates(PublishedPrerequisiteKindsViewBuilder b)]) =
      _$PublishedPrerequisiteKindsView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishedPrerequisiteKindsViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishedPrerequisiteKindsView> get serializer =>
      _$PublishedPrerequisiteKindsViewSerializer();
}

class _$PublishedPrerequisiteKindsViewSerializer
    implements PrimitiveSerializer<PublishedPrerequisiteKindsView> {
  @override
  final Iterable<Type> types = const [
    PublishedPrerequisiteKindsView,
    _$PublishedPrerequisiteKindsView
  ];

  @override
  final String wireName = r'PublishedPrerequisiteKindsView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishedPrerequisiteKindsView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'prerequisite_kinds';
    yield serializers.serialize(
      object.prerequisiteKinds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishedPrerequisiteKindsView object, {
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
    required PublishedPrerequisiteKindsViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'policy_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.policyVersionId = valueDes;
          break;
        case r'prerequisite_kinds':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.prerequisiteKinds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishedPrerequisiteKindsView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishedPrerequisiteKindsViewBuilder();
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

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_ethics_approval_view.g.dart';

/// UniversityResearchEthicsApprovalView
///
/// Properties:
/// * [id]
/// * [projectId]
/// * [scope]
/// * [siteIds]
/// * [validFrom]
/// * [validTo]
/// * [state]
/// * [stateChangedAt]
@BuiltValue()
abstract class UniversityResearchEthicsApprovalView
    implements
        Built<
          UniversityResearchEthicsApprovalView,
          UniversityResearchEthicsApprovalViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'project_id')
  String get projectId;

  @BuiltValueField(wireName: r'scope')
  BuiltList<String> get scope;

  @BuiltValueField(wireName: r'site_ids')
  BuiltList<String> get siteIds;

  @BuiltValueField(wireName: r'valid_from')
  DateTime get validFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime? get validTo;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'state_changed_at')
  DateTime? get stateChangedAt;

  UniversityResearchEthicsApprovalView._();

  factory UniversityResearchEthicsApprovalView([
    void updates(UniversityResearchEthicsApprovalViewBuilder b),
  ]) = _$UniversityResearchEthicsApprovalView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchEthicsApprovalViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchEthicsApprovalView> get serializer =>
      _$UniversityResearchEthicsApprovalViewSerializer();
}

class _$UniversityResearchEthicsApprovalViewSerializer
    implements PrimitiveSerializer<UniversityResearchEthicsApprovalView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchEthicsApprovalView,
    _$UniversityResearchEthicsApprovalView,
  ];

  @override
  final String wireName = r'UniversityResearchEthicsApprovalView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchEthicsApprovalView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'project_id';
    yield serializers.serialize(
      object.projectId,
      specifiedType: const FullType(String),
    );
    yield r'scope';
    yield serializers.serialize(
      object.scope,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'site_ids';
    yield serializers.serialize(
      object.siteIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'valid_from';
    yield serializers.serialize(
      object.validFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'valid_to';
    yield object.validTo == null
        ? null
        : serializers.serialize(
            object.validTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'state_changed_at';
    yield object.stateChangedAt == null
        ? null
        : serializers.serialize(
            object.stateChangedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchEthicsApprovalView object, {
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
    required UniversityResearchEthicsApprovalViewBuilder result,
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
        case r'project_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.projectId = valueDes;
          break;
        case r'scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.scope.replace(valueDes);
          break;
        case r'site_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.siteIds.replace(valueDes);
          break;
        case r'valid_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.validFrom = valueDes;
          break;
        case r'valid_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.validTo = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'state_changed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.stateChangedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchEthicsApprovalView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchEthicsApprovalViewBuilder();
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

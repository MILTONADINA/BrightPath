//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_publication_view.g.dart';

/// UniversityResearchPublicationView
///
/// Properties:
/// * [id]
/// * [label] - Provenance disclaimer derived from provenance_status
/// * [projectId]
/// * [identifierKind]
/// * [identifierValue]
/// * [contributorRoles]
/// * [venue]
/// * [provenanceStatus]
/// * [publicDisclosure]
@BuiltValue()
abstract class UniversityResearchPublicationView
    implements
        Built<
          UniversityResearchPublicationView,
          UniversityResearchPublicationViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Provenance disclaimer derived from provenance_status
  @BuiltValueField(wireName: r'label')
  String get label;

  @BuiltValueField(wireName: r'project_id')
  String get projectId;

  @BuiltValueField(wireName: r'identifier_kind')
  String get identifierKind;

  @BuiltValueField(wireName: r'identifier_value')
  String get identifierValue;

  @BuiltValueField(wireName: r'contributor_roles')
  BuiltList<String> get contributorRoles;

  @BuiltValueField(wireName: r'venue')
  String get venue;

  @BuiltValueField(wireName: r'provenance_status')
  UniversityResearchPublicationViewProvenanceStatusEnum get provenanceStatus;
  // enum provenanceStatusEnum {  UNVERIFIED,  VERIFIED_BY_CONFIGURED_SOURCE,  };

  @BuiltValueField(wireName: r'public_disclosure')
  bool get publicDisclosure;

  UniversityResearchPublicationView._();

  factory UniversityResearchPublicationView([
    void updates(UniversityResearchPublicationViewBuilder b),
  ]) = _$UniversityResearchPublicationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchPublicationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchPublicationView> get serializer =>
      _$UniversityResearchPublicationViewSerializer();
}

class _$UniversityResearchPublicationViewSerializer
    implements PrimitiveSerializer<UniversityResearchPublicationView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchPublicationView,
    _$UniversityResearchPublicationView,
  ];

  @override
  final String wireName = r'UniversityResearchPublicationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchPublicationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    yield r'project_id';
    yield serializers.serialize(
      object.projectId,
      specifiedType: const FullType(String),
    );
    yield r'identifier_kind';
    yield serializers.serialize(
      object.identifierKind,
      specifiedType: const FullType(String),
    );
    yield r'identifier_value';
    yield serializers.serialize(
      object.identifierValue,
      specifiedType: const FullType(String),
    );
    yield r'contributor_roles';
    yield serializers.serialize(
      object.contributorRoles,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'venue';
    yield serializers.serialize(
      object.venue,
      specifiedType: const FullType(String),
    );
    yield r'provenance_status';
    yield serializers.serialize(
      object.provenanceStatus,
      specifiedType: const FullType(
        UniversityResearchPublicationViewProvenanceStatusEnum,
      ),
    );
    yield r'public_disclosure';
    yield serializers.serialize(
      object.publicDisclosure,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchPublicationView object, {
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
    required UniversityResearchPublicationViewBuilder result,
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
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.label = valueDes;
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
        case r'identifier_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.identifierKind = valueDes;
          break;
        case r'identifier_value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.identifierValue = valueDes;
          break;
        case r'contributor_roles':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.contributorRoles.replace(valueDes);
          break;
        case r'venue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.venue = valueDes;
          break;
        case r'provenance_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityResearchPublicationViewProvenanceStatusEnum,
                    ),
                  )
                  as UniversityResearchPublicationViewProvenanceStatusEnum;
          result.provenanceStatus = valueDes;
          break;
        case r'public_disclosure':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.publicDisclosure = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchPublicationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchPublicationViewBuilder();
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

class UniversityResearchPublicationViewProvenanceStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UNVERIFIED')
  static const UniversityResearchPublicationViewProvenanceStatusEnum
  UNVERIFIED =
      _$universityResearchPublicationViewProvenanceStatusEnum_UNVERIFIED;
  @BuiltValueEnumConst(wireName: r'VERIFIED_BY_CONFIGURED_SOURCE')
  static const UniversityResearchPublicationViewProvenanceStatusEnum
  VERIFIED_BY_CONFIGURED_SOURCE =
      _$universityResearchPublicationViewProvenanceStatusEnum_VERIFIED_BY_CONFIGURED_SOURCE;

  static Serializer<UniversityResearchPublicationViewProvenanceStatusEnum>
  get serializer =>
      _$universityResearchPublicationViewProvenanceStatusEnumSerializer;

  const UniversityResearchPublicationViewProvenanceStatusEnum._(String name)
    : super(name);

  static BuiltSet<UniversityResearchPublicationViewProvenanceStatusEnum>
  get values => _$universityResearchPublicationViewProvenanceStatusEnumValues;
  static UniversityResearchPublicationViewProvenanceStatusEnum valueOf(
    String name,
  ) => _$universityResearchPublicationViewProvenanceStatusEnumValueOf(name);
}

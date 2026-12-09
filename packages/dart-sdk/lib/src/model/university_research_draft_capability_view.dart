//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_draft_capability_view.g.dart';

/// UniversityResearchDraftCapabilityView
///
/// Properties:
/// * [objectId]
/// * [version]
/// * [contentDigest]
/// * [purpose]
/// * [expiresAt] - Expiry instant in epoch milliseconds
@BuiltValue()
abstract class UniversityResearchDraftCapabilityView
    implements
        Built<
          UniversityResearchDraftCapabilityView,
          UniversityResearchDraftCapabilityViewBuilder
        > {
  @BuiltValueField(wireName: r'objectId')
  String get objectId;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'contentDigest')
  String get contentDigest;

  @BuiltValueField(wireName: r'purpose')
  UniversityResearchDraftCapabilityViewPurposeEnum get purpose;
  // enum purposeEnum {  draft_access,  };

  /// Expiry instant in epoch milliseconds
  @BuiltValueField(wireName: r'expiresAt')
  int get expiresAt;

  UniversityResearchDraftCapabilityView._();

  factory UniversityResearchDraftCapabilityView([
    void updates(UniversityResearchDraftCapabilityViewBuilder b),
  ]) = _$UniversityResearchDraftCapabilityView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchDraftCapabilityViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchDraftCapabilityView> get serializer =>
      _$UniversityResearchDraftCapabilityViewSerializer();
}

class _$UniversityResearchDraftCapabilityViewSerializer
    implements PrimitiveSerializer<UniversityResearchDraftCapabilityView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchDraftCapabilityView,
    _$UniversityResearchDraftCapabilityView,
  ];

  @override
  final String wireName = r'UniversityResearchDraftCapabilityView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchDraftCapabilityView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'objectId';
    yield serializers.serialize(
      object.objectId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'contentDigest';
    yield serializers.serialize(
      object.contentDigest,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(
        UniversityResearchDraftCapabilityViewPurposeEnum,
      ),
    );
    yield r'expiresAt';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchDraftCapabilityView object, {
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
    required UniversityResearchDraftCapabilityViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'objectId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.objectId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'contentDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentDigest = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityResearchDraftCapabilityViewPurposeEnum,
                    ),
                  )
                  as UniversityResearchDraftCapabilityViewPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'expiresAt':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchDraftCapabilityView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchDraftCapabilityViewBuilder();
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

class UniversityResearchDraftCapabilityViewPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft_access')
  static const UniversityResearchDraftCapabilityViewPurposeEnum draftAccess =
      _$universityResearchDraftCapabilityViewPurposeEnum_draftAccess;

  static Serializer<UniversityResearchDraftCapabilityViewPurposeEnum>
  get serializer =>
      _$universityResearchDraftCapabilityViewPurposeEnumSerializer;

  const UniversityResearchDraftCapabilityViewPurposeEnum._(String name)
    : super(name);

  static BuiltSet<UniversityResearchDraftCapabilityViewPurposeEnum>
  get values => _$universityResearchDraftCapabilityViewPurposeEnumValues;
  static UniversityResearchDraftCapabilityViewPurposeEnum valueOf(
    String name,
  ) => _$universityResearchDraftCapabilityViewPurposeEnumValueOf(name);
}

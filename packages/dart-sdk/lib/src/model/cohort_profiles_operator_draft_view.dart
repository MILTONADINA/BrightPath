//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_operator_draft_view.g.dart';

/// CohortProfilesOperatorDraftView
///
/// Properties:
/// * [id]
/// * [kind]
/// * [contentDigest]
/// * [createdAt]
@BuiltValue()
abstract class CohortProfilesOperatorDraftView
    implements
        Built<CohortProfilesOperatorDraftView,
            CohortProfilesOperatorDraftViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  CohortProfilesOperatorDraftViewKindEnum get kind;
  // enum kindEnum {  LOCALE_EVIDENCE,  SIGNAL_INVENTORY,  RELEASE_MANIFEST,  };

  @BuiltValueField(wireName: r'content_digest')
  String get contentDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  CohortProfilesOperatorDraftView._();

  factory CohortProfilesOperatorDraftView(
          [void updates(CohortProfilesOperatorDraftViewBuilder b)]) =
      _$CohortProfilesOperatorDraftView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesOperatorDraftViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesOperatorDraftView> get serializer =>
      _$CohortProfilesOperatorDraftViewSerializer();
}

class _$CohortProfilesOperatorDraftViewSerializer
    implements PrimitiveSerializer<CohortProfilesOperatorDraftView> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesOperatorDraftView,
    _$CohortProfilesOperatorDraftView
  ];

  @override
  final String wireName = r'CohortProfilesOperatorDraftView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesOperatorDraftView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(CohortProfilesOperatorDraftViewKindEnum),
    );
    yield r'content_digest';
    yield serializers.serialize(
      object.contentDigest,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesOperatorDraftView object, {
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
    required CohortProfilesOperatorDraftViewBuilder result,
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
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CohortProfilesOperatorDraftViewKindEnum),
          ) as CohortProfilesOperatorDraftViewKindEnum;
          result.kind = valueDes;
          break;
        case r'content_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.contentDigest = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesOperatorDraftView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesOperatorDraftViewBuilder();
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

class CohortProfilesOperatorDraftViewKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LOCALE_EVIDENCE')
  static const CohortProfilesOperatorDraftViewKindEnum LOCALE_EVIDENCE =
      _$cohortProfilesOperatorDraftViewKindEnum_LOCALE_EVIDENCE;
  @BuiltValueEnumConst(wireName: r'SIGNAL_INVENTORY')
  static const CohortProfilesOperatorDraftViewKindEnum SIGNAL_INVENTORY =
      _$cohortProfilesOperatorDraftViewKindEnum_SIGNAL_INVENTORY;
  @BuiltValueEnumConst(wireName: r'RELEASE_MANIFEST')
  static const CohortProfilesOperatorDraftViewKindEnum RELEASE_MANIFEST =
      _$cohortProfilesOperatorDraftViewKindEnum_RELEASE_MANIFEST;

  static Serializer<CohortProfilesOperatorDraftViewKindEnum> get serializer =>
      _$cohortProfilesOperatorDraftViewKindEnumSerializer;

  const CohortProfilesOperatorDraftViewKindEnum._(String name) : super(name);

  static BuiltSet<CohortProfilesOperatorDraftViewKindEnum> get values =>
      _$cohortProfilesOperatorDraftViewKindEnumValues;
  static CohortProfilesOperatorDraftViewKindEnum valueOf(String name) =>
      _$cohortProfilesOperatorDraftViewKindEnumValueOf(name);
}

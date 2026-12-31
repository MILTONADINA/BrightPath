//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/release_verification_failure_view.dart';
import 'package:brightpath_api/src/model/release_manifest_list_item_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_manifest_page_view.g.dart';

/// ReleaseManifestPageView
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextCursor]
/// * [verificationFailures]
@BuiltValue()
abstract class ReleaseManifestPageView
    implements Built<ReleaseManifestPageView, ReleaseManifestPageViewBuilder> {
  @BuiltValueField(wireName: r'pagination')
  ReleaseManifestPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<ReleaseManifestListItemView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'verification_failures')
  BuiltList<ReleaseVerificationFailureView> get verificationFailures;

  ReleaseManifestPageView._();

  factory ReleaseManifestPageView(
          [void updates(ReleaseManifestPageViewBuilder b)]) =
      _$ReleaseManifestPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseManifestPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseManifestPageView> get serializer =>
      _$ReleaseManifestPageViewSerializer();
}

class _$ReleaseManifestPageViewSerializer
    implements PrimitiveSerializer<ReleaseManifestPageView> {
  @override
  final Iterable<Type> types = const [
    ReleaseManifestPageView,
    _$ReleaseManifestPageView
  ];

  @override
  final String wireName = r'ReleaseManifestPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseManifestPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(ReleaseManifestPageViewPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(ReleaseManifestListItemView)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'verification_failures';
    yield serializers.serialize(
      object.verificationFailures,
      specifiedType:
          const FullType(BuiltList, [FullType(ReleaseVerificationFailureView)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReleaseManifestPageView object, {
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
    required ReleaseManifestPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ReleaseManifestPageViewPaginationEnum),
          ) as ReleaseManifestPageViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(ReleaseManifestListItemView)]),
          ) as BuiltList<ReleaseManifestListItemView>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'verification_failures':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(ReleaseVerificationFailureView)]),
          ) as BuiltList<ReleaseVerificationFailureView>;
          result.verificationFailures.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReleaseManifestPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseManifestPageViewBuilder();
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

class ReleaseManifestPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ReleaseManifestPageViewPaginationEnum LIVE_KEYSET =
      _$releaseManifestPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<ReleaseManifestPageViewPaginationEnum> get serializer =>
      _$releaseManifestPageViewPaginationEnumSerializer;

  const ReleaseManifestPageViewPaginationEnum._(String name) : super(name);

  static BuiltSet<ReleaseManifestPageViewPaginationEnum> get values =>
      _$releaseManifestPageViewPaginationEnumValues;
  static ReleaseManifestPageViewPaginationEnum valueOf(String name) =>
      _$releaseManifestPageViewPaginationEnumValueOf(name);
}

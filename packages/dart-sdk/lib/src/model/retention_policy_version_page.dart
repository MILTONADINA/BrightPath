//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/retention_policy_version_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'retention_policy_version_page.g.dart';

/// RetentionPolicyVersionPage
///
/// Properties:
/// * [hasMore]
/// * [nextCursor]
/// * [pagination]
/// * [data]
@BuiltValue()
abstract class RetentionPolicyVersionPage
    implements
        Built<RetentionPolicyVersionPage, RetentionPolicyVersionPageBuilder> {
  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  RetentionPolicyVersionPagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<RetentionPolicyVersionView> get data;

  RetentionPolicyVersionPage._();

  factory RetentionPolicyVersionPage(
          [void updates(RetentionPolicyVersionPageBuilder b)]) =
      _$RetentionPolicyVersionPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RetentionPolicyVersionPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RetentionPolicyVersionPage> get serializer =>
      _$RetentionPolicyVersionPageSerializer();
}

class _$RetentionPolicyVersionPageSerializer
    implements PrimitiveSerializer<RetentionPolicyVersionPage> {
  @override
  final Iterable<Type> types = const [
    RetentionPolicyVersionPage,
    _$RetentionPolicyVersionPage
  ];

  @override
  final String wireName = r'RetentionPolicyVersionPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RetentionPolicyVersionPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(RetentionPolicyVersionPagePaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(RetentionPolicyVersionView)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RetentionPolicyVersionPage object, {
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
    required RetentionPolicyVersionPageBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'has_more':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(RetentionPolicyVersionPagePaginationEnum),
          ) as RetentionPolicyVersionPagePaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(RetentionPolicyVersionView)]),
          ) as BuiltList<RetentionPolicyVersionView>;
          result.data.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RetentionPolicyVersionPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RetentionPolicyVersionPageBuilder();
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

class RetentionPolicyVersionPagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RetentionPolicyVersionPagePaginationEnum LIVE_KEYSET =
      _$retentionPolicyVersionPagePaginationEnum_LIVE_KEYSET;

  static Serializer<RetentionPolicyVersionPagePaginationEnum> get serializer =>
      _$retentionPolicyVersionPagePaginationEnumSerializer;

  const RetentionPolicyVersionPagePaginationEnum._(String name) : super(name);

  static BuiltSet<RetentionPolicyVersionPagePaginationEnum> get values =>
      _$retentionPolicyVersionPagePaginationEnumValues;
  static RetentionPolicyVersionPagePaginationEnum valueOf(String name) =>
      _$retentionPolicyVersionPagePaginationEnumValueOf(name);
}

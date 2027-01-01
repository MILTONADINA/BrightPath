//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/supervisor_project_choice.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'supervisor_project_page.g.dart';

/// SupervisorProjectPage
///
/// Properties:
/// * [pagination]
/// * [projects]
/// * [nextCursor]
@BuiltValue()
abstract class SupervisorProjectPage
    implements Built<SupervisorProjectPage, SupervisorProjectPageBuilder> {
  @BuiltValueField(wireName: r'pagination')
  SupervisorProjectPagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'projects')
  BuiltList<SupervisorProjectChoice> get projects;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  SupervisorProjectPage._();

  factory SupervisorProjectPage(
      [void updates(SupervisorProjectPageBuilder b)]) = _$SupervisorProjectPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SupervisorProjectPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SupervisorProjectPage> get serializer =>
      _$SupervisorProjectPageSerializer();
}

class _$SupervisorProjectPageSerializer
    implements PrimitiveSerializer<SupervisorProjectPage> {
  @override
  final Iterable<Type> types = const [
    SupervisorProjectPage,
    _$SupervisorProjectPage
  ];

  @override
  final String wireName = r'SupervisorProjectPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SupervisorProjectPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(SupervisorProjectPagePaginationEnum),
    );
    yield r'projects';
    yield serializers.serialize(
      object.projects,
      specifiedType:
          const FullType(BuiltList, [FullType(SupervisorProjectChoice)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SupervisorProjectPage object, {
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
    required SupervisorProjectPageBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SupervisorProjectPagePaginationEnum),
          ) as SupervisorProjectPagePaginationEnum;
          result.pagination = valueDes;
          break;
        case r'projects':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(SupervisorProjectChoice)]),
          ) as BuiltList<SupervisorProjectChoice>;
          result.projects.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SupervisorProjectPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SupervisorProjectPageBuilder();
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

class SupervisorProjectPagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const SupervisorProjectPagePaginationEnum LIVE_KEYSET =
      _$supervisorProjectPagePaginationEnum_LIVE_KEYSET;

  static Serializer<SupervisorProjectPagePaginationEnum> get serializer =>
      _$supervisorProjectPagePaginationEnumSerializer;

  const SupervisorProjectPagePaginationEnum._(String name) : super(name);

  static BuiltSet<SupervisorProjectPagePaginationEnum> get values =>
      _$supervisorProjectPagePaginationEnumValues;
  static SupervisorProjectPagePaginationEnum valueOf(String name) =>
      _$supervisorProjectPagePaginationEnumValueOf(name);
}

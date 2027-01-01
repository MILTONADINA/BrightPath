//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/supervisor_person_choice.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'supervisor_choices_view.g.dart';

/// SupervisorChoicesView
///
/// Properties:
/// * [pagination]
/// * [staff]
/// * [learners]
/// * [codes]
/// * [nextCursor]
@BuiltValue()
abstract class SupervisorChoicesView
    implements Built<SupervisorChoicesView, SupervisorChoicesViewBuilder> {
  @BuiltValueField(wireName: r'pagination')
  SupervisorChoicesViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'staff')
  BuiltList<SupervisorPersonChoice> get staff;

  @BuiltValueField(wireName: r'learners')
  BuiltList<SupervisorPersonChoice> get learners;

  @BuiltValueField(wireName: r'codes')
  BuiltList<String> get codes;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  SupervisorChoicesView._();

  factory SupervisorChoicesView(
      [void updates(SupervisorChoicesViewBuilder b)]) = _$SupervisorChoicesView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SupervisorChoicesViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SupervisorChoicesView> get serializer =>
      _$SupervisorChoicesViewSerializer();
}

class _$SupervisorChoicesViewSerializer
    implements PrimitiveSerializer<SupervisorChoicesView> {
  @override
  final Iterable<Type> types = const [
    SupervisorChoicesView,
    _$SupervisorChoicesView
  ];

  @override
  final String wireName = r'SupervisorChoicesView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SupervisorChoicesView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(SupervisorChoicesViewPaginationEnum),
    );
    yield r'staff';
    yield serializers.serialize(
      object.staff,
      specifiedType:
          const FullType(BuiltList, [FullType(SupervisorPersonChoice)]),
    );
    yield r'learners';
    yield serializers.serialize(
      object.learners,
      specifiedType:
          const FullType(BuiltList, [FullType(SupervisorPersonChoice)]),
    );
    yield r'codes';
    yield serializers.serialize(
      object.codes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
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
    SupervisorChoicesView object, {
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
    required SupervisorChoicesViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SupervisorChoicesViewPaginationEnum),
          ) as SupervisorChoicesViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'staff':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(SupervisorPersonChoice)]),
          ) as BuiltList<SupervisorPersonChoice>;
          result.staff.replace(valueDes);
          break;
        case r'learners':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(SupervisorPersonChoice)]),
          ) as BuiltList<SupervisorPersonChoice>;
          result.learners.replace(valueDes);
          break;
        case r'codes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.codes.replace(valueDes);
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
  SupervisorChoicesView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SupervisorChoicesViewBuilder();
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

class SupervisorChoicesViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const SupervisorChoicesViewPaginationEnum LIVE_KEYSET =
      _$supervisorChoicesViewPaginationEnum_LIVE_KEYSET;

  static Serializer<SupervisorChoicesViewPaginationEnum> get serializer =>
      _$supervisorChoicesViewPaginationEnumSerializer;

  const SupervisorChoicesViewPaginationEnum._(String name) : super(name);

  static BuiltSet<SupervisorChoicesViewPaginationEnum> get values =>
      _$supervisorChoicesViewPaginationEnumValues;
  static SupervisorChoicesViewPaginationEnum valueOf(String name) =>
      _$supervisorChoicesViewPaginationEnumValueOf(name);
}

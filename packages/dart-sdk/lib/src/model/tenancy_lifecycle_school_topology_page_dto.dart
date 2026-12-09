//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tenancy_lifecycle_topology_node_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_school_topology_page_dto.g.dart';

/// TenancyLifecycleSchoolTopologyPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class TenancyLifecycleSchoolTopologyPageDto
    implements
        Built<
          TenancyLifecycleSchoolTopologyPageDto,
          TenancyLifecycleSchoolTopologyPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<TenancyLifecycleTopologyNodeDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  TenancyLifecycleSchoolTopologyPageDto._();

  factory TenancyLifecycleSchoolTopologyPageDto([
    void updates(TenancyLifecycleSchoolTopologyPageDtoBuilder b),
  ]) = _$TenancyLifecycleSchoolTopologyPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleSchoolTopologyPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleSchoolTopologyPageDto> get serializer =>
      _$TenancyLifecycleSchoolTopologyPageDtoSerializer();
}

class _$TenancyLifecycleSchoolTopologyPageDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleSchoolTopologyPageDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleSchoolTopologyPageDto,
    _$TenancyLifecycleSchoolTopologyPageDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleSchoolTopologyPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleSchoolTopologyPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(TenancyLifecycleTopologyNodeDto),
      ]),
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
    TenancyLifecycleSchoolTopologyPageDto object, {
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
    required TenancyLifecycleSchoolTopologyPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TenancyLifecycleTopologyNodeDto),
                    ]),
                  )
                  as BuiltList<TenancyLifecycleTopologyNodeDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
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
  TenancyLifecycleSchoolTopologyPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleSchoolTopologyPageDtoBuilder();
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

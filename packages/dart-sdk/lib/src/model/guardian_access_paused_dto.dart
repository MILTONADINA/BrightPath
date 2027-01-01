//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/guardian_access_paused_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'guardian_access_paused_dto.g.dart';

/// GuardianAccessPausedDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [complete]
/// * [pagination]
@BuiltValue()
abstract class GuardianAccessPausedDto
    implements Built<GuardianAccessPausedDto, GuardianAccessPausedDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<GuardianAccessPausedItemDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'complete')
  bool get complete;

  @BuiltValueField(wireName: r'pagination')
  GuardianAccessPausedDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  GuardianAccessPausedDto._();

  factory GuardianAccessPausedDto(
          [void updates(GuardianAccessPausedDtoBuilder b)]) =
      _$GuardianAccessPausedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GuardianAccessPausedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GuardianAccessPausedDto> get serializer =>
      _$GuardianAccessPausedDtoSerializer();
}

class _$GuardianAccessPausedDtoSerializer
    implements PrimitiveSerializer<GuardianAccessPausedDto> {
  @override
  final Iterable<Type> types = const [
    GuardianAccessPausedDto,
    _$GuardianAccessPausedDto
  ];

  @override
  final String wireName = r'GuardianAccessPausedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GuardianAccessPausedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(GuardianAccessPausedItemDto)]),
    );
    if (object.nextCursor != null) {
      yield r'next_cursor';
      yield serializers.serialize(
        object.nextCursor,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(GuardianAccessPausedDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GuardianAccessPausedDto object, {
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
    required GuardianAccessPausedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(GuardianAccessPausedItemDto)]),
          ) as BuiltList<GuardianAccessPausedItemDto>;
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
        case r'complete':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.complete = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(GuardianAccessPausedDtoPaginationEnum),
          ) as GuardianAccessPausedDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GuardianAccessPausedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GuardianAccessPausedDtoBuilder();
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

class GuardianAccessPausedDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const GuardianAccessPausedDtoPaginationEnum LIVE_KEYSET =
      _$guardianAccessPausedDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<GuardianAccessPausedDtoPaginationEnum> get serializer =>
      _$guardianAccessPausedDtoPaginationEnumSerializer;

  const GuardianAccessPausedDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<GuardianAccessPausedDtoPaginationEnum> get values =>
      _$guardianAccessPausedDtoPaginationEnumValues;
  static GuardianAccessPausedDtoPaginationEnum valueOf(String name) =>
      _$guardianAccessPausedDtoPaginationEnumValueOf(name);
}

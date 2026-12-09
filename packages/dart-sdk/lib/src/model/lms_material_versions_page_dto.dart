//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_material_version_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_material_versions_page_dto.g.dart';

/// LmsMaterialVersionsPageDto
///
/// Properties:
/// * [data]
/// * [limit]
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class LmsMaterialVersionsPageDto
    implements
        Built<LmsMaterialVersionsPageDto, LmsMaterialVersionsPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<LmsMaterialVersionDto> get data;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  num? get nextCursor;

  LmsMaterialVersionsPageDto._();

  factory LmsMaterialVersionsPageDto([
    void updates(LmsMaterialVersionsPageDtoBuilder b),
  ]) = _$LmsMaterialVersionsPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsMaterialVersionsPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsMaterialVersionsPageDto> get serializer =>
      _$LmsMaterialVersionsPageDtoSerializer();
}

class _$LmsMaterialVersionsPageDtoSerializer
    implements PrimitiveSerializer<LmsMaterialVersionsPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsMaterialVersionsPageDto,
    _$LmsMaterialVersionsPageDto,
  ];

  @override
  final String wireName = r'LmsMaterialVersionsPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsMaterialVersionsPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsMaterialVersionDto),
      ]),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsMaterialVersionsPageDto object, {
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
    required LmsMaterialVersionsPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsMaterialVersionDto),
                    ]),
                  )
                  as BuiltList<LmsMaterialVersionDto>;
          result.data.replace(valueDes);
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.limit = valueDes;
          break;
        case r'hasMore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        case r'nextCursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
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
  LmsMaterialVersionsPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsMaterialVersionsPageDtoBuilder();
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

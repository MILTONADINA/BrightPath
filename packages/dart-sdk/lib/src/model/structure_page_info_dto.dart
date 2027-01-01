//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'structure_page_info_dto.g.dart';

/// StructurePageInfoDto
///
/// Properties:
/// * [hasMore]
/// * [nextCursor]
/// * [total]
@BuiltValue()
abstract class StructurePageInfoDto
    implements Built<StructurePageInfoDto, StructurePageInfoDtoBuilder> {
  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'total')
  num get total;

  StructurePageInfoDto._();

  factory StructurePageInfoDto([void updates(StructurePageInfoDtoBuilder b)]) =
      _$StructurePageInfoDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StructurePageInfoDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StructurePageInfoDto> get serializer =>
      _$StructurePageInfoDtoSerializer();
}

class _$StructurePageInfoDtoSerializer
    implements PrimitiveSerializer<StructurePageInfoDto> {
  @override
  final Iterable<Type> types = const [
    StructurePageInfoDto,
    _$StructurePageInfoDto
  ];

  @override
  final String wireName = r'StructurePageInfoDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StructurePageInfoDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
            specifiedType: const FullType.nullable(String),
          );
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StructurePageInfoDto object, {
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
    required StructurePageInfoDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'hasMore':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        case r'nextCursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.total = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StructurePageInfoDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StructurePageInfoDtoBuilder();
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

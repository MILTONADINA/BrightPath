//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'full_platform_coverage_page_dto.g.dart';

/// FullPlatformCoveragePageDto
///
/// Properties:
/// * [next]
@BuiltValue()
abstract class FullPlatformCoveragePageDto
    implements
        Built<FullPlatformCoveragePageDto, FullPlatformCoveragePageDtoBuilder> {
  @BuiltValueField(wireName: r'next')
  String? get next;

  FullPlatformCoveragePageDto._();

  factory FullPlatformCoveragePageDto([
    void updates(FullPlatformCoveragePageDtoBuilder b),
  ]) = _$FullPlatformCoveragePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FullPlatformCoveragePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FullPlatformCoveragePageDto> get serializer =>
      _$FullPlatformCoveragePageDtoSerializer();
}

class _$FullPlatformCoveragePageDtoSerializer
    implements PrimitiveSerializer<FullPlatformCoveragePageDto> {
  @override
  final Iterable<Type> types = const [
    FullPlatformCoveragePageDto,
    _$FullPlatformCoveragePageDto,
  ];

  @override
  final String wireName = r'FullPlatformCoveragePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FullPlatformCoveragePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'next';
    yield object.next == null
        ? null
        : serializers.serialize(
            object.next,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    FullPlatformCoveragePageDto object, {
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
    required FullPlatformCoveragePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'next':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.next = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FullPlatformCoveragePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FullPlatformCoveragePageDtoBuilder();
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

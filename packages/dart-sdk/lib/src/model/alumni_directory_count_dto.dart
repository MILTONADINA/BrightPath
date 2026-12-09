//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_directory_count_dto.g.dart';

/// AlumniDirectoryCountDto
///
/// Properties:
/// * [disclosed]
/// * [count]
@BuiltValue()
abstract class AlumniDirectoryCountDto
    implements Built<AlumniDirectoryCountDto, AlumniDirectoryCountDtoBuilder> {
  @BuiltValueField(wireName: r'disclosed')
  bool get disclosed;

  @BuiltValueField(wireName: r'count')
  num? get count;

  AlumniDirectoryCountDto._();

  factory AlumniDirectoryCountDto([
    void updates(AlumniDirectoryCountDtoBuilder b),
  ]) = _$AlumniDirectoryCountDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniDirectoryCountDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniDirectoryCountDto> get serializer =>
      _$AlumniDirectoryCountDtoSerializer();
}

class _$AlumniDirectoryCountDtoSerializer
    implements PrimitiveSerializer<AlumniDirectoryCountDto> {
  @override
  final Iterable<Type> types = const [
    AlumniDirectoryCountDto,
    _$AlumniDirectoryCountDto,
  ];

  @override
  final String wireName = r'AlumniDirectoryCountDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniDirectoryCountDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'disclosed';
    yield serializers.serialize(
      object.disclosed,
      specifiedType: const FullType(bool),
    );
    if (object.count != null) {
      yield r'count';
      yield serializers.serialize(
        object.count,
        specifiedType: const FullType.nullable(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniDirectoryCountDto object, {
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
    required AlumniDirectoryCountDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'disclosed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.disclosed = valueDes;
          break;
        case r'count':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.count = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniDirectoryCountDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniDirectoryCountDtoBuilder();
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

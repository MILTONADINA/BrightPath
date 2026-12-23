//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_completion_view_dto.g.dart';

/// LmsCompletionViewDto
///
/// Properties:
/// * [id]
/// * [version]
/// * [source_]
/// * [revokedAt]
@BuiltValue()
abstract class LmsCompletionViewDto
    implements Built<LmsCompletionViewDto, LmsCompletionViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'source')
  String get source_;

  @BuiltValueField(wireName: r'revokedAt')
  DateTime? get revokedAt;

  LmsCompletionViewDto._();

  factory LmsCompletionViewDto([void updates(LmsCompletionViewDtoBuilder b)]) =
      _$LmsCompletionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsCompletionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsCompletionViewDto> get serializer =>
      _$LmsCompletionViewDtoSerializer();
}

class _$LmsCompletionViewDtoSerializer
    implements PrimitiveSerializer<LmsCompletionViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsCompletionViewDto,
    _$LmsCompletionViewDto
  ];

  @override
  final String wireName = r'LmsCompletionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsCompletionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'source';
    yield serializers.serialize(
      object.source_,
      specifiedType: const FullType(String),
    );
    yield r'revokedAt';
    yield object.revokedAt == null
        ? null
        : serializers.serialize(
            object.revokedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsCompletionViewDto object, {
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
    required LmsCompletionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'source':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.source_ = valueDes;
          break;
        case r'revokedAt':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.revokedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsCompletionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsCompletionViewDtoBuilder();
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

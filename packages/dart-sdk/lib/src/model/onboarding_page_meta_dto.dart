//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'onboarding_page_meta_dto.g.dart';

/// OnboardingPageMetaDto
///
/// Properties:
/// * [total] - Rows matching the filter
/// * [limit]
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class OnboardingPageMetaDto
    implements Built<OnboardingPageMetaDto, OnboardingPageMetaDtoBuilder> {
  /// Rows matching the filter
  @BuiltValueField(wireName: r'total')
  int get total;

  @BuiltValueField(wireName: r'limit')
  int get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  OnboardingPageMetaDto._();

  factory OnboardingPageMetaDto([
    void updates(OnboardingPageMetaDtoBuilder b),
  ]) = _$OnboardingPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OnboardingPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OnboardingPageMetaDto> get serializer =>
      _$OnboardingPageMetaDtoSerializer();
}

class _$OnboardingPageMetaDtoSerializer
    implements PrimitiveSerializer<OnboardingPageMetaDto> {
  @override
  final Iterable<Type> types = const [
    OnboardingPageMetaDto,
    _$OnboardingPageMetaDto,
  ];

  @override
  final String wireName = r'OnboardingPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OnboardingPageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(int),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(int),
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
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    OnboardingPageMetaDto object, {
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
    required OnboardingPageMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.total = valueDes;
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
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
  OnboardingPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OnboardingPageMetaDtoBuilder();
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

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_page_meta_dto.g.dart';

/// LocalePolicyPageMetaDto
///
/// Properties:
/// * [nextCursor]
/// * [complete] - True when this page is the last page (declared completeness)
@BuiltValue()
abstract class LocalePolicyPageMetaDto
    implements Built<LocalePolicyPageMetaDto, LocalePolicyPageMetaDtoBuilder> {
  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  /// True when this page is the last page (declared completeness)
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  LocalePolicyPageMetaDto._();

  factory LocalePolicyPageMetaDto([
    void updates(LocalePolicyPageMetaDtoBuilder b),
  ]) = _$LocalePolicyPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyPageMetaDto> get serializer =>
      _$LocalePolicyPageMetaDtoSerializer();
}

class _$LocalePolicyPageMetaDtoSerializer
    implements PrimitiveSerializer<LocalePolicyPageMetaDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyPageMetaDto,
    _$LocalePolicyPageMetaDto,
  ];

  @override
  final String wireName = r'LocalePolicyPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyPageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.nextCursor != null) {
      yield r'nextCursor';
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
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyPageMetaDto object, {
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
    required LocalePolicyPageMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyPageMetaDtoBuilder();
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

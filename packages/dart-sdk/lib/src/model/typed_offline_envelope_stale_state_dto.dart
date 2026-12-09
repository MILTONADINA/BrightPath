//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'typed_offline_envelope_stale_state_dto.g.dart';

/// TypedOfflineEnvelopeStaleStateDto
///
/// Properties:
/// * [maxAgeSeconds]
/// * [onStale]
@BuiltValue()
abstract class TypedOfflineEnvelopeStaleStateDto
    implements
        Built<
          TypedOfflineEnvelopeStaleStateDto,
          TypedOfflineEnvelopeStaleStateDtoBuilder
        > {
  @BuiltValueField(wireName: r'max_age_seconds')
  num get maxAgeSeconds;

  @BuiltValueField(wireName: r'on_stale')
  TypedOfflineEnvelopeStaleStateDtoOnStaleEnum get onStale;
  // enum onStaleEnum {  LOCK,  READ_ONLY_LABELLED,  };

  TypedOfflineEnvelopeStaleStateDto._();

  factory TypedOfflineEnvelopeStaleStateDto([
    void updates(TypedOfflineEnvelopeStaleStateDtoBuilder b),
  ]) = _$TypedOfflineEnvelopeStaleStateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TypedOfflineEnvelopeStaleStateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TypedOfflineEnvelopeStaleStateDto> get serializer =>
      _$TypedOfflineEnvelopeStaleStateDtoSerializer();
}

class _$TypedOfflineEnvelopeStaleStateDtoSerializer
    implements PrimitiveSerializer<TypedOfflineEnvelopeStaleStateDto> {
  @override
  final Iterable<Type> types = const [
    TypedOfflineEnvelopeStaleStateDto,
    _$TypedOfflineEnvelopeStaleStateDto,
  ];

  @override
  final String wireName = r'TypedOfflineEnvelopeStaleStateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TypedOfflineEnvelopeStaleStateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'max_age_seconds';
    yield serializers.serialize(
      object.maxAgeSeconds,
      specifiedType: const FullType(num),
    );
    yield r'on_stale';
    yield serializers.serialize(
      object.onStale,
      specifiedType: const FullType(
        TypedOfflineEnvelopeStaleStateDtoOnStaleEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TypedOfflineEnvelopeStaleStateDto object, {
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
    required TypedOfflineEnvelopeStaleStateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'max_age_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxAgeSeconds = valueDes;
          break;
        case r'on_stale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TypedOfflineEnvelopeStaleStateDtoOnStaleEnum,
                    ),
                  )
                  as TypedOfflineEnvelopeStaleStateDtoOnStaleEnum;
          result.onStale = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TypedOfflineEnvelopeStaleStateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TypedOfflineEnvelopeStaleStateDtoBuilder();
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

class TypedOfflineEnvelopeStaleStateDtoOnStaleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LOCK')
  static const TypedOfflineEnvelopeStaleStateDtoOnStaleEnum LOCK =
      _$typedOfflineEnvelopeStaleStateDtoOnStaleEnum_LOCK;
  @BuiltValueEnumConst(wireName: r'READ_ONLY_LABELLED')
  static const TypedOfflineEnvelopeStaleStateDtoOnStaleEnum READ_ONLY_LABELLED =
      _$typedOfflineEnvelopeStaleStateDtoOnStaleEnum_READ_ONLY_LABELLED;

  static Serializer<TypedOfflineEnvelopeStaleStateDtoOnStaleEnum>
  get serializer => _$typedOfflineEnvelopeStaleStateDtoOnStaleEnumSerializer;

  const TypedOfflineEnvelopeStaleStateDtoOnStaleEnum._(String name)
    : super(name);

  static BuiltSet<TypedOfflineEnvelopeStaleStateDtoOnStaleEnum> get values =>
      _$typedOfflineEnvelopeStaleStateDtoOnStaleEnumValues;
  static TypedOfflineEnvelopeStaleStateDtoOnStaleEnum valueOf(String name) =>
      _$typedOfflineEnvelopeStaleStateDtoOnStaleEnumValueOf(name);
}

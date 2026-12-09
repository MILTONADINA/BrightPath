//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_publish_ceremony_dto.g.dart';

/// TertiaryPublishCeremonyDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [ceremonyKey] - Stable key shared by every version of one ceremony
/// * [title]
/// * [audience] - Audience this ceremony version is for
/// * [capacity]
/// * [intervalStart]
/// * [intervalEnd] - Exclusive end (half-open interval)
@BuiltValue()
abstract class TertiaryPublishCeremonyDto
    implements
        Built<TertiaryPublishCeremonyDto, TertiaryPublishCeremonyDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Stable key shared by every version of one ceremony
  @BuiltValueField(wireName: r'ceremony_key')
  String get ceremonyKey;

  @BuiltValueField(wireName: r'title')
  String get title;

  /// Audience this ceremony version is for
  @BuiltValueField(wireName: r'audience')
  String get audience;

  @BuiltValueField(wireName: r'capacity')
  num get capacity;

  @BuiltValueField(wireName: r'interval_start')
  DateTime get intervalStart;

  /// Exclusive end (half-open interval)
  @BuiltValueField(wireName: r'interval_end')
  DateTime get intervalEnd;

  TertiaryPublishCeremonyDto._();

  factory TertiaryPublishCeremonyDto([
    void updates(TertiaryPublishCeremonyDtoBuilder b),
  ]) = _$TertiaryPublishCeremonyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryPublishCeremonyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryPublishCeremonyDto> get serializer =>
      _$TertiaryPublishCeremonyDtoSerializer();
}

class _$TertiaryPublishCeremonyDtoSerializer
    implements PrimitiveSerializer<TertiaryPublishCeremonyDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryPublishCeremonyDto,
    _$TertiaryPublishCeremonyDto,
  ];

  @override
  final String wireName = r'TertiaryPublishCeremonyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryPublishCeremonyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'ceremony_key';
    yield serializers.serialize(
      object.ceremonyKey,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(num),
    );
    yield r'interval_start';
    yield serializers.serialize(
      object.intervalStart,
      specifiedType: const FullType(DateTime),
    );
    yield r'interval_end';
    yield serializers.serialize(
      object.intervalEnd,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryPublishCeremonyDto object, {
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
    required TertiaryPublishCeremonyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'ceremony_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ceremonyKey = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audience = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.capacity = valueDes;
          break;
        case r'interval_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.intervalStart = valueDes;
          break;
        case r'interval_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.intervalEnd = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryPublishCeremonyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryPublishCeremonyDtoBuilder();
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

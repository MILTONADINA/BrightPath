//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'manifest_counts_dto.g.dart';

/// ManifestCountsDto
///
/// Properties:
/// * [total]
/// * [assigned]
/// * [boarded]
/// * [alighted]
/// * [uncertain]
@BuiltValue()
abstract class ManifestCountsDto
    implements Built<ManifestCountsDto, ManifestCountsDtoBuilder> {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'assigned')
  num get assigned;

  @BuiltValueField(wireName: r'boarded')
  num get boarded;

  @BuiltValueField(wireName: r'alighted')
  num get alighted;

  @BuiltValueField(wireName: r'uncertain')
  num get uncertain;

  ManifestCountsDto._();

  factory ManifestCountsDto([void updates(ManifestCountsDtoBuilder b)]) =
      _$ManifestCountsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ManifestCountsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ManifestCountsDto> get serializer =>
      _$ManifestCountsDtoSerializer();
}

class _$ManifestCountsDtoSerializer
    implements PrimitiveSerializer<ManifestCountsDto> {
  @override
  final Iterable<Type> types = const [ManifestCountsDto, _$ManifestCountsDto];

  @override
  final String wireName = r'ManifestCountsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ManifestCountsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
    yield r'assigned';
    yield serializers.serialize(
      object.assigned,
      specifiedType: const FullType(num),
    );
    yield r'boarded';
    yield serializers.serialize(
      object.boarded,
      specifiedType: const FullType(num),
    );
    yield r'alighted';
    yield serializers.serialize(
      object.alighted,
      specifiedType: const FullType(num),
    );
    yield r'uncertain';
    yield serializers.serialize(
      object.uncertain,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ManifestCountsDto object, {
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
    required ManifestCountsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.total = valueDes;
          break;
        case r'assigned':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.assigned = valueDes;
          break;
        case r'boarded':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.boarded = valueDes;
          break;
        case r'alighted':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.alighted = valueDes;
          break;
        case r'uncertain':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.uncertain = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ManifestCountsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ManifestCountsDtoBuilder();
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

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'scheduled_research_publication.g.dart';

/// ScheduledResearchPublication
///
/// Properties:
/// * [id]
/// * [version]
/// * [validFrom]
/// * [validTo]
@BuiltValue()
abstract class ScheduledResearchPublication
    implements
        Built<ScheduledResearchPublication,
            ScheduledResearchPublicationBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'valid_from')
  DateTime get validFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime? get validTo;

  ScheduledResearchPublication._();

  factory ScheduledResearchPublication(
          [void updates(ScheduledResearchPublicationBuilder b)]) =
      _$ScheduledResearchPublication;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ScheduledResearchPublicationBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ScheduledResearchPublication> get serializer =>
      _$ScheduledResearchPublicationSerializer();
}

class _$ScheduledResearchPublicationSerializer
    implements PrimitiveSerializer<ScheduledResearchPublication> {
  @override
  final Iterable<Type> types = const [
    ScheduledResearchPublication,
    _$ScheduledResearchPublication
  ];

  @override
  final String wireName = r'ScheduledResearchPublication';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ScheduledResearchPublication object, {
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
    yield r'valid_from';
    yield serializers.serialize(
      object.validFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'valid_to';
    yield object.validTo == null
        ? null
        : serializers.serialize(
            object.validTo,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ScheduledResearchPublication object, {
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
    required ScheduledResearchPublicationBuilder result,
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
        case r'valid_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.validFrom = valueDes;
          break;
        case r'valid_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.validTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ScheduledResearchPublication deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ScheduledResearchPublicationBuilder();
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

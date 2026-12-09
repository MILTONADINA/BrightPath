//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jc_newsletter_state_dto.g.dart';

/// AlumniJcNewsletterStateDto
///
/// Properties:
/// * [id]
/// * [status] - DRAFT or APPROVED
/// * [version]
@BuiltValue()
abstract class AlumniJcNewsletterStateDto
    implements
        Built<AlumniJcNewsletterStateDto, AlumniJcNewsletterStateDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// DRAFT or APPROVED
  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'version')
  num get version;

  AlumniJcNewsletterStateDto._();

  factory AlumniJcNewsletterStateDto([
    void updates(AlumniJcNewsletterStateDtoBuilder b),
  ]) = _$AlumniJcNewsletterStateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJcNewsletterStateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJcNewsletterStateDto> get serializer =>
      _$AlumniJcNewsletterStateDtoSerializer();
}

class _$AlumniJcNewsletterStateDtoSerializer
    implements PrimitiveSerializer<AlumniJcNewsletterStateDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJcNewsletterStateDto,
    _$AlumniJcNewsletterStateDto,
  ];

  @override
  final String wireName = r'AlumniJcNewsletterStateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJcNewsletterStateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJcNewsletterStateDto object, {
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
    required AlumniJcNewsletterStateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJcNewsletterStateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJcNewsletterStateDtoBuilder();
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

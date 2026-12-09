//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_offline_representation_dto.g.dart';

/// LmsOfflineRepresentationDto
///
/// Properties:
/// * [id]
/// * [codec]
/// * [container]
/// * [byteSize]
/// * [measuredCompatible]
@BuiltValue()
abstract class LmsOfflineRepresentationDto
    implements
        Built<LmsOfflineRepresentationDto, LmsOfflineRepresentationDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'codec')
  String get codec;

  @BuiltValueField(wireName: r'container')
  String get container;

  @BuiltValueField(wireName: r'byte_size')
  num get byteSize;

  @BuiltValueField(wireName: r'measured_compatible')
  bool get measuredCompatible;

  LmsOfflineRepresentationDto._();

  factory LmsOfflineRepresentationDto([
    void updates(LmsOfflineRepresentationDtoBuilder b),
  ]) = _$LmsOfflineRepresentationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsOfflineRepresentationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsOfflineRepresentationDto> get serializer =>
      _$LmsOfflineRepresentationDtoSerializer();
}

class _$LmsOfflineRepresentationDtoSerializer
    implements PrimitiveSerializer<LmsOfflineRepresentationDto> {
  @override
  final Iterable<Type> types = const [
    LmsOfflineRepresentationDto,
    _$LmsOfflineRepresentationDto,
  ];

  @override
  final String wireName = r'LmsOfflineRepresentationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsOfflineRepresentationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'codec';
    yield serializers.serialize(
      object.codec,
      specifiedType: const FullType(String),
    );
    yield r'container';
    yield serializers.serialize(
      object.container,
      specifiedType: const FullType(String),
    );
    yield r'byte_size';
    yield serializers.serialize(
      object.byteSize,
      specifiedType: const FullType(num),
    );
    yield r'measured_compatible';
    yield serializers.serialize(
      object.measuredCompatible,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsOfflineRepresentationDto object, {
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
    required LmsOfflineRepresentationDtoBuilder result,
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
        case r'codec':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.codec = valueDes;
          break;
        case r'container':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.container = valueDes;
          break;
        case r'byte_size':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.byteSize = valueDes;
          break;
        case r'measured_compatible':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.measuredCompatible = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsOfflineRepresentationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsOfflineRepresentationDtoBuilder();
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

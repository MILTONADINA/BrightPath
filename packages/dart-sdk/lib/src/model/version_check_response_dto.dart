//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'version_check_response_dto.g.dart';

/// VersionCheckResponseDto
///
/// Properties:
/// * [currentVersion]
/// * [minimumVersion]
/// * [updateUrl]
/// * [isForceUpdate]
@BuiltValue()
abstract class VersionCheckResponseDto
    implements Built<VersionCheckResponseDto, VersionCheckResponseDtoBuilder> {
  @BuiltValueField(wireName: r'currentVersion')
  String get currentVersion;

  @BuiltValueField(wireName: r'minimumVersion')
  String get minimumVersion;

  @BuiltValueField(wireName: r'updateUrl')
  String get updateUrl;

  @BuiltValueField(wireName: r'isForceUpdate')
  bool get isForceUpdate;

  VersionCheckResponseDto._();

  factory VersionCheckResponseDto([
    void updates(VersionCheckResponseDtoBuilder b),
  ]) = _$VersionCheckResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VersionCheckResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VersionCheckResponseDto> get serializer =>
      _$VersionCheckResponseDtoSerializer();
}

class _$VersionCheckResponseDtoSerializer
    implements PrimitiveSerializer<VersionCheckResponseDto> {
  @override
  final Iterable<Type> types = const [
    VersionCheckResponseDto,
    _$VersionCheckResponseDto,
  ];

  @override
  final String wireName = r'VersionCheckResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VersionCheckResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currentVersion';
    yield serializers.serialize(
      object.currentVersion,
      specifiedType: const FullType(String),
    );
    yield r'minimumVersion';
    yield serializers.serialize(
      object.minimumVersion,
      specifiedType: const FullType(String),
    );
    yield r'updateUrl';
    yield serializers.serialize(
      object.updateUrl,
      specifiedType: const FullType(String),
    );
    yield r'isForceUpdate';
    yield serializers.serialize(
      object.isForceUpdate,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    VersionCheckResponseDto object, {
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
    required VersionCheckResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'currentVersion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currentVersion = valueDes;
          break;
        case r'minimumVersion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.minimumVersion = valueDes;
          break;
        case r'updateUrl':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.updateUrl = valueDes;
          break;
        case r'isForceUpdate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isForceUpdate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VersionCheckResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VersionCheckResponseDtoBuilder();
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

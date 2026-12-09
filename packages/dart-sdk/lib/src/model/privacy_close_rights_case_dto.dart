//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_close_rights_case_dto.g.dart';

/// PrivacyCloseRightsCaseDto
///
/// Properties:
/// * [expectedVersion]
/// * [notice] - Plain-language notice sent through the school
/// * [appealPath] - How the requester appeals the outcome
@BuiltValue()
abstract class PrivacyCloseRightsCaseDto
    implements
        Built<PrivacyCloseRightsCaseDto, PrivacyCloseRightsCaseDtoBuilder> {
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// Plain-language notice sent through the school
  @BuiltValueField(wireName: r'notice')
  String get notice;

  /// How the requester appeals the outcome
  @BuiltValueField(wireName: r'appeal_path')
  String get appealPath;

  PrivacyCloseRightsCaseDto._();

  factory PrivacyCloseRightsCaseDto([
    void updates(PrivacyCloseRightsCaseDtoBuilder b),
  ]) = _$PrivacyCloseRightsCaseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyCloseRightsCaseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyCloseRightsCaseDto> get serializer =>
      _$PrivacyCloseRightsCaseDtoSerializer();
}

class _$PrivacyCloseRightsCaseDtoSerializer
    implements PrimitiveSerializer<PrivacyCloseRightsCaseDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyCloseRightsCaseDto,
    _$PrivacyCloseRightsCaseDto,
  ];

  @override
  final String wireName = r'PrivacyCloseRightsCaseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyCloseRightsCaseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'notice';
    yield serializers.serialize(
      object.notice,
      specifiedType: const FullType(String),
    );
    yield r'appeal_path';
    yield serializers.serialize(
      object.appealPath,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyCloseRightsCaseDto object, {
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
    required PrivacyCloseRightsCaseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'notice':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notice = valueDes;
          break;
        case r'appeal_path':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appealPath = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyCloseRightsCaseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyCloseRightsCaseDtoBuilder();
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

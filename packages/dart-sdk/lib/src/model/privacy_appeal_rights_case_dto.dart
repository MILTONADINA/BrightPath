//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_appeal_rights_case_dto.g.dart';

/// PrivacyAppealRightsCaseDto
///
/// Properties:
/// * [expectedVersion] - Case version read by the handler (compare-and-set)
/// * [reason]
@BuiltValue()
abstract class PrivacyAppealRightsCaseDto
    implements
        Built<PrivacyAppealRightsCaseDto, PrivacyAppealRightsCaseDtoBuilder> {
  /// Case version read by the handler (compare-and-set)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  PrivacyAppealRightsCaseDto._();

  factory PrivacyAppealRightsCaseDto([
    void updates(PrivacyAppealRightsCaseDtoBuilder b),
  ]) = _$PrivacyAppealRightsCaseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyAppealRightsCaseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyAppealRightsCaseDto> get serializer =>
      _$PrivacyAppealRightsCaseDtoSerializer();
}

class _$PrivacyAppealRightsCaseDtoSerializer
    implements PrimitiveSerializer<PrivacyAppealRightsCaseDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyAppealRightsCaseDto,
    _$PrivacyAppealRightsCaseDto,
  ];

  @override
  final String wireName = r'PrivacyAppealRightsCaseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyAppealRightsCaseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyAppealRightsCaseDto object, {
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
    required PrivacyAppealRightsCaseDtoBuilder result,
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyAppealRightsCaseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyAppealRightsCaseDtoBuilder();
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

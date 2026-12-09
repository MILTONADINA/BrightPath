//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_check_restriction_dto.g.dart';

/// PrivacyCheckRestrictionDto
///
/// Properties:
/// * [subjectRef]
/// * [operation]
/// * [purpose]
/// * [dataClasses]
@BuiltValue()
abstract class PrivacyCheckRestrictionDto
    implements
        Built<PrivacyCheckRestrictionDto, PrivacyCheckRestrictionDtoBuilder> {
  @BuiltValueField(wireName: r'subject_ref')
  String get subjectRef;

  @BuiltValueField(wireName: r'operation')
  String get operation;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'data_classes')
  BuiltList<String> get dataClasses;

  PrivacyCheckRestrictionDto._();

  factory PrivacyCheckRestrictionDto([
    void updates(PrivacyCheckRestrictionDtoBuilder b),
  ]) = _$PrivacyCheckRestrictionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyCheckRestrictionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyCheckRestrictionDto> get serializer =>
      _$PrivacyCheckRestrictionDtoSerializer();
}

class _$PrivacyCheckRestrictionDtoSerializer
    implements PrimitiveSerializer<PrivacyCheckRestrictionDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyCheckRestrictionDto,
    _$PrivacyCheckRestrictionDto,
  ];

  @override
  final String wireName = r'PrivacyCheckRestrictionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyCheckRestrictionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'subject_ref';
    yield serializers.serialize(
      object.subjectRef,
      specifiedType: const FullType(String),
    );
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'data_classes';
    yield serializers.serialize(
      object.dataClasses,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyCheckRestrictionDto object, {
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
    required PrivacyCheckRestrictionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'subject_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectRef = valueDes;
          break;
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operation = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'data_classes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.dataClasses.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyCheckRestrictionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyCheckRestrictionDtoBuilder();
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

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/record_user_consent_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_user_consents_dto.g.dart';

/// RecordUserConsentsDto
///
/// Properties:
/// * [consents]
@BuiltValue()
abstract class RecordUserConsentsDto
    implements Built<RecordUserConsentsDto, RecordUserConsentsDtoBuilder> {
  @BuiltValueField(wireName: r'consents')
  BuiltList<RecordUserConsentDto> get consents;

  RecordUserConsentsDto._();

  factory RecordUserConsentsDto([
    void updates(RecordUserConsentsDtoBuilder b),
  ]) = _$RecordUserConsentsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordUserConsentsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordUserConsentsDto> get serializer =>
      _$RecordUserConsentsDtoSerializer();
}

class _$RecordUserConsentsDtoSerializer
    implements PrimitiveSerializer<RecordUserConsentsDto> {
  @override
  final Iterable<Type> types = const [
    RecordUserConsentsDto,
    _$RecordUserConsentsDto,
  ];

  @override
  final String wireName = r'RecordUserConsentsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordUserConsentsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'consents';
    yield serializers.serialize(
      object.consents,
      specifiedType: const FullType(BuiltList, [
        FullType(RecordUserConsentDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordUserConsentsDto object, {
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
    required RecordUserConsentsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'consents':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RecordUserConsentDto),
                    ]),
                  )
                  as BuiltList<RecordUserConsentDto>;
          result.consents.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordUserConsentsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordUserConsentsDtoBuilder();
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

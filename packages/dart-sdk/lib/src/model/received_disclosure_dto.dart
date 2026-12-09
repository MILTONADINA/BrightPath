//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'received_disclosure_dto.g.dart';

/// ReceivedDisclosureDto
///
/// Properties:
/// * [id]
/// * [reason]
/// * [recipient]
/// * [lawfulBasisCode]
/// * [fields]
/// * [decidedAt]
@BuiltValue()
abstract class ReceivedDisclosureDto
    implements Built<ReceivedDisclosureDto, ReceivedDisclosureDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'recipient')
  String get recipient;

  @BuiltValueField(wireName: r'lawful_basis_code')
  String get lawfulBasisCode;

  @BuiltValueField(wireName: r'fields')
  BuiltList<String> get fields;

  @BuiltValueField(wireName: r'decided_at')
  DateTime get decidedAt;

  ReceivedDisclosureDto._();

  factory ReceivedDisclosureDto([
    void updates(ReceivedDisclosureDtoBuilder b),
  ]) = _$ReceivedDisclosureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReceivedDisclosureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReceivedDisclosureDto> get serializer =>
      _$ReceivedDisclosureDtoSerializer();
}

class _$ReceivedDisclosureDtoSerializer
    implements PrimitiveSerializer<ReceivedDisclosureDto> {
  @override
  final Iterable<Type> types = const [
    ReceivedDisclosureDto,
    _$ReceivedDisclosureDto,
  ];

  @override
  final String wireName = r'ReceivedDisclosureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReceivedDisclosureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'recipient';
    yield serializers.serialize(
      object.recipient,
      specifiedType: const FullType(String),
    );
    yield r'lawful_basis_code';
    yield serializers.serialize(
      object.lawfulBasisCode,
      specifiedType: const FullType(String),
    );
    yield r'fields';
    yield serializers.serialize(
      object.fields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'decided_at';
    yield serializers.serialize(
      object.decidedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReceivedDisclosureDto object, {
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
    required ReceivedDisclosureDtoBuilder result,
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'recipient':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipient = valueDes;
          break;
        case r'lawful_basis_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lawfulBasisCode = valueDes;
          break;
        case r'fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.fields.replace(valueDes);
          break;
        case r'decided_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.decidedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReceivedDisclosureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReceivedDisclosureDtoBuilder();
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

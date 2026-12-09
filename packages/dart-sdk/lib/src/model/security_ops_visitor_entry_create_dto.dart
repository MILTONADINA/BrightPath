//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_ops_visitor_entry_create_dto.g.dart';

/// SecurityOpsVisitorEntryCreateDto
///
/// Properties:
/// * [id] - Client id; the intent_id
/// * [visitorName]
/// * [purpose]
/// * [hostName] - Who is being visited
/// * [idDocumentNumber] - Only when the school entry procedure names it
/// * [phone] - Only when the school entry procedure names it
/// * [email] - Only when the school entry procedure names it
@BuiltValue()
abstract class SecurityOpsVisitorEntryCreateDto
    implements
        Built<
          SecurityOpsVisitorEntryCreateDto,
          SecurityOpsVisitorEntryCreateDtoBuilder
        > {
  /// Client id; the intent_id
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'visitor_name')
  String get visitorName;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  /// Who is being visited
  @BuiltValueField(wireName: r'host_name')
  String? get hostName;

  /// Only when the school entry procedure names it
  @BuiltValueField(wireName: r'id_document_number')
  String? get idDocumentNumber;

  /// Only when the school entry procedure names it
  @BuiltValueField(wireName: r'phone')
  String? get phone;

  /// Only when the school entry procedure names it
  @BuiltValueField(wireName: r'email')
  String? get email;

  SecurityOpsVisitorEntryCreateDto._();

  factory SecurityOpsVisitorEntryCreateDto([
    void updates(SecurityOpsVisitorEntryCreateDtoBuilder b),
  ]) = _$SecurityOpsVisitorEntryCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityOpsVisitorEntryCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityOpsVisitorEntryCreateDto> get serializer =>
      _$SecurityOpsVisitorEntryCreateDtoSerializer();
}

class _$SecurityOpsVisitorEntryCreateDtoSerializer
    implements PrimitiveSerializer<SecurityOpsVisitorEntryCreateDto> {
  @override
  final Iterable<Type> types = const [
    SecurityOpsVisitorEntryCreateDto,
    _$SecurityOpsVisitorEntryCreateDto,
  ];

  @override
  final String wireName = r'SecurityOpsVisitorEntryCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityOpsVisitorEntryCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'visitor_name';
    yield serializers.serialize(
      object.visitorName,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    if (object.hostName != null) {
      yield r'host_name';
      yield serializers.serialize(
        object.hostName,
        specifiedType: const FullType(String),
      );
    }
    if (object.idDocumentNumber != null) {
      yield r'id_document_number';
      yield serializers.serialize(
        object.idDocumentNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.phone != null) {
      yield r'phone';
      yield serializers.serialize(
        object.phone,
        specifiedType: const FullType(String),
      );
    }
    if (object.email != null) {
      yield r'email';
      yield serializers.serialize(
        object.email,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityOpsVisitorEntryCreateDto object, {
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
    required SecurityOpsVisitorEntryCreateDtoBuilder result,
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
        case r'visitor_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.visitorName = valueDes;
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
        case r'host_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hostName = valueDes;
          break;
        case r'id_document_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.idDocumentNumber = valueDes;
          break;
        case r'phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phone = valueDes;
          break;
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.email = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityOpsVisitorEntryCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityOpsVisitorEntryCreateDtoBuilder();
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

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_email_dto.g.dart';

/// BulkEmailDto
///
/// Properties:
/// * [tenantIds] - Tenant ids to target
/// * [subject] - Email subject
/// * [body] - Email body (plain text or HTML)
@BuiltValue()
abstract class BulkEmailDto
    implements Built<BulkEmailDto, BulkEmailDtoBuilder> {
  /// Tenant ids to target
  @BuiltValueField(wireName: r'tenantIds')
  BuiltList<String> get tenantIds;

  /// Email subject
  @BuiltValueField(wireName: r'subject')
  String get subject;

  /// Email body (plain text or HTML)
  @BuiltValueField(wireName: r'body')
  String get body;

  BulkEmailDto._();

  factory BulkEmailDto([void updates(BulkEmailDtoBuilder b)]) = _$BulkEmailDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkEmailDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkEmailDto> get serializer => _$BulkEmailDtoSerializer();
}

class _$BulkEmailDtoSerializer implements PrimitiveSerializer<BulkEmailDto> {
  @override
  final Iterable<Type> types = const [BulkEmailDto, _$BulkEmailDto];

  @override
  final String wireName = r'BulkEmailDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkEmailDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tenantIds';
    yield serializers.serialize(
      object.tenantIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'subject';
    yield serializers.serialize(
      object.subject,
      specifiedType: const FullType(String),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkEmailDto object, {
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
    required BulkEmailDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenantIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.tenantIds.replace(valueDes);
          break;
        case r'subject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subject = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.body = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkEmailDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkEmailDtoBuilder();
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

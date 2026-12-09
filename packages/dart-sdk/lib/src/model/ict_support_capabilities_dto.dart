//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_support_capabilities_dto.g.dart';

/// IctSupportCapabilitiesDto
///
/// Properties:
/// * [capabilities] - ICT operation capabilities the verified principal holds for at least one school. Empty while OWNER-GRANT-001 is undecided.
@BuiltValue()
abstract class IctSupportCapabilitiesDto
    implements
        Built<IctSupportCapabilitiesDto, IctSupportCapabilitiesDtoBuilder> {
  /// ICT operation capabilities the verified principal holds for at least one school. Empty while OWNER-GRANT-001 is undecided.
  @BuiltValueField(wireName: r'capabilities')
  BuiltList<String> get capabilities;

  IctSupportCapabilitiesDto._();

  factory IctSupportCapabilitiesDto([
    void updates(IctSupportCapabilitiesDtoBuilder b),
  ]) = _$IctSupportCapabilitiesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctSupportCapabilitiesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctSupportCapabilitiesDto> get serializer =>
      _$IctSupportCapabilitiesDtoSerializer();
}

class _$IctSupportCapabilitiesDtoSerializer
    implements PrimitiveSerializer<IctSupportCapabilitiesDto> {
  @override
  final Iterable<Type> types = const [
    IctSupportCapabilitiesDto,
    _$IctSupportCapabilitiesDto,
  ];

  @override
  final String wireName = r'IctSupportCapabilitiesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctSupportCapabilitiesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'capabilities';
    yield serializers.serialize(
      object.capabilities,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctSupportCapabilitiesDto object, {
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
    required IctSupportCapabilitiesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'capabilities':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.capabilities.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctSupportCapabilitiesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctSupportCapabilitiesDtoBuilder();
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

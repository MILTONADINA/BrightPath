//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cancellation_terms_version_dto.g.dart';

/// CancellationTermsVersionDto
///
/// Properties:
/// * [id]
/// * [version]
/// * [state]
/// * [noticePeriodDays]
/// * [appealPeriodDays]
/// * [reactivationWindowDays]
/// * [retainedPaths]
/// * [sourceRef]
/// * [validFrom]
/// * [validTo]
/// * [draftedBy]
@BuiltValue()
abstract class CancellationTermsVersionDto
    implements
        Built<CancellationTermsVersionDto, CancellationTermsVersionDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'notice_period_days')
  num get noticePeriodDays;

  @BuiltValueField(wireName: r'appeal_period_days')
  num get appealPeriodDays;

  @BuiltValueField(wireName: r'reactivation_window_days')
  num get reactivationWindowDays;

  @BuiltValueField(wireName: r'retained_paths')
  BuiltList<String> get retainedPaths;

  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  @BuiltValueField(wireName: r'valid_from')
  DateTime get validFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime? get validTo;

  @BuiltValueField(wireName: r'drafted_by')
  String? get draftedBy;

  CancellationTermsVersionDto._();

  factory CancellationTermsVersionDto(
          [void updates(CancellationTermsVersionDtoBuilder b)]) =
      _$CancellationTermsVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CancellationTermsVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CancellationTermsVersionDto> get serializer =>
      _$CancellationTermsVersionDtoSerializer();
}

class _$CancellationTermsVersionDtoSerializer
    implements PrimitiveSerializer<CancellationTermsVersionDto> {
  @override
  final Iterable<Type> types = const [
    CancellationTermsVersionDto,
    _$CancellationTermsVersionDto
  ];

  @override
  final String wireName = r'CancellationTermsVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CancellationTermsVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'notice_period_days';
    yield serializers.serialize(
      object.noticePeriodDays,
      specifiedType: const FullType(num),
    );
    yield r'appeal_period_days';
    yield serializers.serialize(
      object.appealPeriodDays,
      specifiedType: const FullType(num),
    );
    yield r'reactivation_window_days';
    yield serializers.serialize(
      object.reactivationWindowDays,
      specifiedType: const FullType(num),
    );
    yield r'retained_paths';
    yield serializers.serialize(
      object.retainedPaths,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
    yield r'valid_from';
    yield serializers.serialize(
      object.validFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'valid_to';
    yield object.validTo == null
        ? null
        : serializers.serialize(
            object.validTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'drafted_by';
    yield object.draftedBy == null
        ? null
        : serializers.serialize(
            object.draftedBy,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    CancellationTermsVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CancellationTermsVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.state = valueDes;
          break;
        case r'notice_period_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.noticePeriodDays = valueDes;
          break;
        case r'appeal_period_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.appealPeriodDays = valueDes;
          break;
        case r'reactivation_window_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.reactivationWindowDays = valueDes;
          break;
        case r'retained_paths':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.retainedPaths.replace(valueDes);
          break;
        case r'source_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceRef = valueDes;
          break;
        case r'valid_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.validFrom = valueDes;
          break;
        case r'valid_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.validTo = valueDes;
          break;
        case r'drafted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.draftedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CancellationTermsVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CancellationTermsVersionDtoBuilder();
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
